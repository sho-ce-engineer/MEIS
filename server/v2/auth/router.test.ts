import { Hono } from 'hono';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

process.env.EMAIL_SERVICE_OWNER ??= 'owner@example.com';
process.env.FRONTEND_URL ??= 'http://localhost:3000';

const verifyRecaptchaMock = vi.fn();
const getUserByEmailMock = vi.fn();
const getInvitationMock = vi.fn();
const addUserWithFacilityMock = vi.fn();
const addInvitedUserMock = vi.fn();
const sendMailMock = vi.fn();

vi.mock('~/server/v2/auth/lib/verifyRecaptcha', () => ({
  verifyRecaptcha: (...args: unknown[]) => verifyRecaptchaMock(...args),
}));

vi.mock('~/server/v2/auth/add-user/service', () => ({
  getUserByEmail: (...args: unknown[]) => getUserByEmailMock(...args),
  getInvitation: (...args: unknown[]) => getInvitationMock(...args),
  addUserWithFacility: (...args: unknown[]) => addUserWithFacilityMock(...args),
  addInvitedUser: (...args: unknown[]) => addInvitedUserMock(...args),
}));

vi.mock('~/server/mail/send-mail', () => ({
  sendMail: (...args: unknown[]) => sendMailMock(...args),
}));

async function buildApp() {
  const { default: authRouter } = await import('./router');
  const { errorHandler } = await import('~/server/v2/lib/error-handler');
  return new Hono().route('/accounts', authRouter).onError(errorHandler);
}

const postJson = (app: Hono, path: string, body: unknown) =>
  app.request(path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });

beforeEach(() => {
  vi.resetModules();
  verifyRecaptchaMock.mockReset();
  verifyRecaptchaMock.mockResolvedValue(true);
});

afterEach(() => {
  vi.clearAllMocks();
});

describe('auth router: POST /accounts（新規登録）', () => {
  const baseBody = {
    email: 'new@test.com',
    password: 'password',
    userName: '山田太郎',
    recaptchaToken: 'recaptcha-token',
  };

  const createdUser = (facilityCode: string, userRole: string) => ({
    userId: 'user-1',
    userEmail: 'new@test.com',
    userName: '山田太郎',
    facilityCode,
    userRole,
  });

  const validInvitation = {
    email: 'new@test.com',
    facilityCode: 'FAC001',
    userRole: 'general',
    expiresAt: new Date(Date.now() + 60 * 60 * 1000).toISOString(),
    facilityName: 'テスト病院',
  };

  beforeEach(() => {
    getUserByEmailMock.mockReset();
    getInvitationMock.mockReset();
    addUserWithFacilityMock.mockReset();
    addInvitedUserMock.mockReset();
    sendMailMock.mockReset();
    getUserByEmailMock.mockResolvedValue(undefined);
    sendMailMock.mockResolvedValue(undefined);
  });

  describe('招待コードなし（新しい施設を作成する）', () => {
    const body = { ...baseBody, facilityName: 'てすと' };

    it('施設を作成し、adminとして登録して200で登録結果を返す。登録者と管理者の2通のメールを送る', async () => {
      addUserWithFacilityMock.mockResolvedValue(
        createdUser('facility-1', 'admin'),
      );

      const app = await buildApp();
      const res = await postJson(app, '/accounts', body);

      expect(res.status).toBe(200);
      expect(await res.json()).toEqual({
        data: {
          message: 'アカウントが作成されました',
          user: {
            userId: 'user-1',
            email: 'new@test.com',
            name: '山田太郎',
            facilityCode: 'facility-1',
            role: 'admin',
          },
        },
      });
      expect(addUserWithFacilityMock).toHaveBeenCalledWith({
        userEmail: 'new@test.com',
        password: 'password',
        userName: '山田太郎',
        facilityName: 'てすと',
      });
      expect(getInvitationMock).not.toHaveBeenCalled();
      expect(addInvitedUserMock).not.toHaveBeenCalled();
      expect(sendMailMock).toHaveBeenCalledTimes(2);
      expect(sendMailMock).toHaveBeenNthCalledWith(
        1,
        'new@test.com',
        'クラウド医療機器管理M.E.I.S｜ユーザー登録が完了しました！',
        expect.stringContaining('山田太郎'),
        expect.stringContaining('山田太郎'),
      );
      expect(sendMailMock).toHaveBeenNthCalledWith(
        2,
        process.env.EMAIL_SERVICE_OWNER,
        'M.E.I.Sに新規ユーザーが登録されました',
        expect.stringContaining('てすと'),
        expect.stringContaining('てすと'),
      );
    });

    it('施設名が無い場合、400になり何も登録しない', async () => {
      const app = await buildApp();
      const res = await postJson(app, '/accounts', baseBody);

      expect(res.status).toBe(400);
      expect(addUserWithFacilityMock).not.toHaveBeenCalled();
    });
  });

  describe('招待コードあり', () => {
    const body = { ...baseBody, inviteCode: 'invite-code-1' };

    it('招待の施設・ロールで登録して200を返す。施設は作成しない', async () => {
      getInvitationMock.mockResolvedValue(validInvitation);
      addInvitedUserMock.mockResolvedValue(createdUser('FAC001', 'general'));

      const app = await buildApp();
      const res = await postJson(app, '/accounts', body);

      expect(res.status).toBe(200);
      expect(getInvitationMock).toHaveBeenCalledWith({
        inviteCode: 'invite-code-1',
      });
      expect(addInvitedUserMock).toHaveBeenCalledWith({
        userEmail: 'new@test.com',
        password: 'password',
        userName: '山田太郎',
        facilityCode: 'FAC001',
        userRole: 'general',
        inviteCode: 'invite-code-1',
      });
      expect(addUserWithFacilityMock).not.toHaveBeenCalled();
      expect(sendMailMock).toHaveBeenNthCalledWith(
        2,
        process.env.EMAIL_SERVICE_OWNER,
        expect.any(String),
        expect.stringContaining('テスト病院'),
        expect.stringContaining('テスト病院'),
      );
    });

    it('招待コードが存在しない場合、404になり登録しない', async () => {
      getInvitationMock.mockResolvedValue(undefined);

      const app = await buildApp();
      const res = await postJson(app, '/accounts', body);

      expect(res.status).toBe(404);
      expect(addInvitedUserMock).not.toHaveBeenCalled();
    });

    it('招待の有効期限が切れている場合、400になり登録しない', async () => {
      getInvitationMock.mockResolvedValue({
        ...validInvitation,
        expiresAt: new Date(Date.now() - 60 * 1000).toISOString(),
      });

      const app = await buildApp();
      const res = await postJson(app, '/accounts', body);

      expect(res.status).toBe(400);
      expect(addInvitedUserMock).not.toHaveBeenCalled();
    });

    it('招待の有効期限がnullの場合、期限切れとして400になる', async () => {
      getInvitationMock.mockResolvedValue({
        ...validInvitation,
        expiresAt: null,
      });

      const app = await buildApp();
      const res = await postJson(app, '/accounts', body);

      expect(res.status).toBe(400);
      expect(addInvitedUserMock).not.toHaveBeenCalled();
    });

    it('招待先のメールアドレスと一致しない場合、400になり登録しない', async () => {
      getInvitationMock.mockResolvedValue({
        ...validInvitation,
        email: 'someone-else@test.com',
      });

      const app = await buildApp();
      const res = await postJson(app, '/accounts', body);

      expect(res.status).toBe(400);
      expect(addInvitedUserMock).not.toHaveBeenCalled();
    });

    it('登録でDBエラーの場合、500になりメールは送らない', async () => {
      getInvitationMock.mockResolvedValue(validInvitation);
      addInvitedUserMock.mockRejectedValue(new Error('DB接続エラー'));

      const app = await buildApp();
      const res = await postJson(app, '/accounts', body);

      expect(res.status).toBe(500);
      expect(sendMailMock).not.toHaveBeenCalled();
    });
  });

  describe('共通の異常系', () => {
    const body = { ...baseBody, facilityName: 'てすと' };

    it('同じメールアドレスのユーザーがいる場合、400になり登録しない', async () => {
      getUserByEmailMock.mockResolvedValue({ userId: 'existing-user' });

      const app = await buildApp();
      const res = await postJson(app, '/accounts', body);

      expect(res.status).toBe(400);
      expect(addUserWithFacilityMock).not.toHaveBeenCalled();
    });

    it('reCAPTCHAの検証に失敗した場合、400になりDBは参照しない', async () => {
      verifyRecaptchaMock.mockResolvedValue(false);

      const app = await buildApp();
      const res = await postJson(app, '/accounts', body);

      expect(res.status).toBe(400);
      expect(getUserByEmailMock).not.toHaveBeenCalled();
    });

    it('reCAPTCHAの検証自体でエラーが起きた場合、500になる', async () => {
      verifyRecaptchaMock.mockRejectedValue(new Error('network error'));

      const app = await buildApp();
      const res = await postJson(app, '/accounts', body);

      expect(res.status).toBe(500);
      expect(getUserByEmailMock).not.toHaveBeenCalled();
    });

    it('ユーザーの登録でDBエラーの場合、500になりメールは送らない', async () => {
      addUserWithFacilityMock.mockRejectedValue(new Error('DB接続エラー'));

      const app = await buildApp();
      const res = await postJson(app, '/accounts', body);

      expect(res.status).toBe(500);
      expect(sendMailMock).not.toHaveBeenCalled();
    });

    it('メール送信に失敗しても、v1と同じく登録は成功として200を返す', async () => {
      addUserWithFacilityMock.mockResolvedValue(
        createdUser('facility-1', 'admin'),
      );
      sendMailMock.mockRejectedValue(new Error('メール送信エラー'));

      const app = await buildApp();
      const res = await postJson(app, '/accounts', body);

      expect(res.status).toBe(200);
      expect(sendMailMock).toHaveBeenCalledTimes(2);
    });

    it.each([
      ['email', { password: 'password', userName: '山田太郎' }],
      ['password', { email: 'new@test.com', userName: '山田太郎' }],
      ['userName', { email: 'new@test.com', password: 'password' }],
    ])('%sが無い場合、400になり何もしない', async (_, partial) => {
      const app = await buildApp();
      const res = await postJson(app, '/accounts', {
        ...partial,
        facilityName: 'てすと',
        recaptchaToken: 'recaptcha-token',
      });

      expect(res.status).toBe(400);
      expect(verifyRecaptchaMock).not.toHaveBeenCalled();
      expect(addUserWithFacilityMock).not.toHaveBeenCalled();
    });
  });
});
