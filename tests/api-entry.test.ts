import { encode } from 'next-auth/jwt';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { getSessionUser } from '~/server/v2/auth/get-session/service';

const { SECRET_KEY } = vi.hoisted(() => {
  const SecretKey = 'test-secret-key';
  Object.assign(process.env, {
    SECRET_KEY: SecretKey,
    EMAIL_SERVICE_USER: 'service@example.com',
    EMAIL_SERVICE_OWNER: 'owner@example.com',
    FRONTEND_URL: 'http://localhost:3000',
    RESEND_API_KEY: 're_test',
  });
  return { SECRET_KEY: SecretKey };
});

vi.mock('~/server/config/db', () => ({ default: { query: vi.fn() } }));
vi.mock('~/server/v2/auth/get-session/service', () => ({
  getSessionUser: vi.fn(),
}));

const generalUser = {
  userId: 'user-1',
  userEmail: 'test@example.com',
  userName: '山田太郎',
  userRole: 'general',
  facilityCode: 'FAC-001',
  facilityName: 'テスト病院',
};

const adminRoutes = [
  ['POST', '/settings/users'],
  ['PUT', '/settings/role'],
  ['DELETE', '/settings/user'],
  ['POST', '/settings/invitations'],
] as const;

// 機能ごとに1つ以上。入口の確認は、機能のrouterに届く前に終わる
const routes = [
  ...adminRoutes,
  ['PATCH', '/settings/user-data'],
  ['GET', '/equipment/types'],
  ['POST', '/inspection/items/list'],
  ['POST', '/inspection/results/history'],
  ['GET', '/issues/count'],
  ['GET', '/notifications/unread-count'],
  ['PATCH', '/notifications/already-read'],
] as const;

describe('APIの入口の確認', () => {
  let fetchApi: (request: Request) => Promise<Response>;

  beforeAll(async () => {
    // Nitroが用意する関数。HonoにRequestをそのまま渡す形に置き換える
    vi.stubGlobal('defineEventHandler', (handler: unknown) => handler);
    vi.stubGlobal('toWebRequest', (request: Request) => request);
    const { default: handler } = await import('~/server/api/v2/[...]');
    fetchApi = handler as unknown as typeof fetchApi;
  });

  beforeEach(() => {
    vi.mocked(getSessionUser).mockReset();
  });

  const requestWithToken = async (method: string, path: string) => {
    const token = await encode({
      token: { userId: 'user-1' },
      secret: SECRET_KEY,
    });
    return fetchApi(
      new Request(`http://localhost/api/v2${path}`, {
        method,
        headers: { Cookie: `auth.token=${token}` },
      }),
    );
  };

  it.each(
    routes,
  )('有効なユーザーが見つからないとき、%s %s は401', async (method, path) => {
    vi.mocked(getSessionUser).mockResolvedValue(undefined as never);

    const res = await requestWithToken(method, path);

    expect(res.status).toBe(401);
  });

  it.each(
    adminRoutes,
  )('一般のユーザーでは、%s %s は403', async (method, path) => {
    vi.mocked(getSessionUser).mockResolvedValue(generalUser);

    const res = await requestWithToken(method, path);

    expect(res.status).toBe(403);
  });
});
