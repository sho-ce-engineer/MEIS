import { Hono } from 'hono';
import { encode } from 'next-auth/jwt';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Variables } from '~/server/v2/auth';

const TEST_SECRET = 'test-secret-key';

vi.mock('~/server/v2/auth/get-session/service', () => ({
  getSessionUser: vi.fn(),
}));

vi.mock('~/server/db', () => ({ getDb: () => ({}) }));

const sessionUser = {
  userId: 'user-1',
  userEmail: 'test@example.com',
  userName: '山田太郎',
  userRole: 'general',
  facilityCode: 'FAC-001',
  facilityName: 'テスト病院',
};

describe('SECRET_KEY未設定時', () => {
  const originalSecretKey = process.env.SECRET_KEY;

  afterEach(() => {
    process.env.SECRET_KEY = originalSecretKey;
    vi.resetModules();
  });

  it('SECRET_KEYが設定されていないとモジュール読み込み時にエラーになる', async () => {
    delete process.env.SECRET_KEY;
    await expect(import('~/server/v2/auth')).rejects.toThrow(
      'SECRET_KEY is not configured',
    );
  });
});

describe('authMiddleware', () => {
  beforeEach(() => {
    process.env.SECRET_KEY = TEST_SECRET;
    vi.resetModules();
  });

  async function mockSessionUser() {
    const { getSessionUser } = await import(
      '~/server/v2/auth/get-session/service'
    );
    return vi.mocked(getSessionUser).mockReset().mockResolvedValue(sessionUser);
  }

  async function buildApp() {
    const { authMiddleware } = await import('~/server/v2/auth');
    const { errorHandler } = await import('~/server/v2/lib/error-handler');
    return new Hono<{ Variables: Variables }>()
      .use('*', authMiddleware)
      .get('/', (c) =>
        c.json({
          userId: c.get('userId'),
          facilityCode: c.get('facilityCode'),
          facilityName: c.get('facilityName'),
          userRole: c.get('userRole'),
        }),
      )
      .onError(errorHandler);
  }

  const createToken = (
    token: Record<string, unknown>,
    { secret = TEST_SECRET, maxAge = 60 * 60 } = {},
  ) => encode({ token, secret, maxAge });

  it('Cookieが無い場合、401で「ログインが必要です。」になる', async () => {
    const app = await buildApp();

    const res = await app.request('/');

    expect(res.status).toBe(401);
    expect(await res.json()).toEqual({ message: 'ログインが必要です。' });
  });

  it('不正なトークンの場合、401になる', async () => {
    const app = await buildApp();

    const res = await app.request('/', {
      headers: { Cookie: 'auth.token=invalid-token' },
    });

    expect(res.status).toBe(401);
  });

  it('期限切れのトークンの場合、401になる', async () => {
    const app = await buildApp();
    const expiredToken = await createToken(
      { sub: 'user-1', userId: 'user-1' },
      { maxAge: -60 },
    );

    const res = await app.request('/', {
      headers: { Cookie: `auth.token=${expiredToken}` },
    });

    expect(res.status).toBe(401);
  });

  it('別の秘密鍵で暗号化されたトークンの場合、401になる', async () => {
    const app = await buildApp();
    const otherSecretToken = await createToken(
      { sub: 'user-1', userId: 'user-1' },
      { secret: 'another-secret-key' },
    );

    const res = await app.request('/', {
      headers: { Cookie: `auth.token=${otherSecretToken}` },
    });

    expect(res.status).toBe(401);
  });

  it('userIdを含まないトークンの場合、401になる', async () => {
    const app = await buildApp();
    const tokenWithoutUserId = await createToken({ sub: 'user-1' });

    const res = await app.request('/', {
      headers: { Cookie: `auth.token=${tokenWithoutUserId}` },
    });

    expect(res.status).toBe(401);
  });

  it('Authorizationヘッダーでトークンを送った場合は受け付けず、401になる', async () => {
    const app = await buildApp();
    const validToken = await createToken({ sub: 'user-1', userId: 'user-1' });

    const res = await app.request('/', {
      headers: { Authorization: `Bearer ${validToken}` },
    });

    expect(res.status).toBe(401);
  });

  it('有効なトークンなら通過し、1回の問い合わせでユーザー・施設・権限がセットされる', async () => {
    const getSessionUser = await mockSessionUser();
    const app = await buildApp();
    const validToken = await createToken({ sub: 'user-1', userId: 'user-1' });

    const res = await app.request('/', {
      headers: { Cookie: `auth.token=${validToken}` },
    });

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({
      userId: 'user-1',
      facilityCode: 'FAC-001',
      facilityName: 'テスト病院',
      userRole: 'general',
    });
    expect(getSessionUser).toHaveBeenCalledExactlyOnceWith({
      userId: 'user-1',
    });
  });

  it('有効なトークンでもユーザーが見つからない場合、401になる', async () => {
    (await mockSessionUser()).mockResolvedValue(undefined as never);
    const app = await buildApp();
    const validToken = await createToken({ sub: 'user-1', userId: 'user-1' });

    const res = await app.request('/', {
      headers: { Cookie: `auth.token=${validToken}` },
    });

    expect(res.status).toBe(401);
    expect(await res.json()).toEqual({ message: 'ログインが必要です。' });
  });

  it('ユーザーの問い合わせに失敗した場合、500になる', async () => {
    (await mockSessionUser()).mockRejectedValue(new Error('DB接続エラー'));
    const app = await buildApp();
    const validToken = await createToken({ sub: 'user-1', userId: 'user-1' });

    const res = await app.request('/', {
      headers: { Cookie: `auth.token=${validToken}` },
    });

    expect(res.status).toBe(500);
    expect(await res.json()).toEqual({
      message: 'サーバーエラーが発生しました。',
    });
  });

  it('認証を通過した後のハンドラーのエラーは、メッセージを書き換えない', async () => {
    await mockSessionUser();
    const { authMiddleware } = await import('~/server/v2/auth');
    const { errorHandler } = await import('~/server/v2/lib/error-handler');
    const { HTTPException } = await import('hono/http-exception');
    const app = new Hono()
      .use('*', authMiddleware)
      .get('/', () => {
        throw new HTTPException(401, { message: 'ハンドラー側のエラー' });
      })
      .onError(errorHandler);
    const validToken = await createToken({ sub: 'user-1', userId: 'user-1' });

    const res = await app.request('/', {
      headers: { Cookie: `auth.token=${validToken}` },
    });

    expect(res.status).toBe(401);
    expect(await res.json()).toEqual({ message: 'ハンドラー側のエラー' });
  });
});

describe('requireAdmin', () => {
  beforeEach(() => {
    process.env.SECRET_KEY = TEST_SECRET;
    vi.resetModules();
  });

  async function requestAs(userRole: string) {
    const { requireAdmin } = await import('~/server/v2/auth');
    const { errorHandler } = await import('~/server/v2/lib/error-handler');
    return new Hono<{ Variables: Variables }>()
      .use('*', async (c, next) => {
        c.set('userRole', userRole);
        await next();
      })
      .use('*', requireAdmin)
      .get('/', (c) => c.body(null, 204))
      .onError(errorHandler)
      .request('/');
  }

  it('権限がadmin以外の場合、403になる', async () => {
    const res = await requestAs('general');

    expect(res.status).toBe(403);
    expect(await res.json()).toEqual({ message: '管理者権限がありません。' });
  });

  it('権限がadminの場合、通過する', async () => {
    expect((await requestAs('admin')).status).toBe(204);
  });
});
