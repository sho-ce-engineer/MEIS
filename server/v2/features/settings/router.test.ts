import { Hono } from 'hono';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DatabaseError, DrizzleQueryError } from '~/server/db';
import type { Variables } from '~/server/v2/auth/middleware';

process.env.RESEND_API_KEY ??= 'test-resend-api-key';
process.env.EMAIL_SERVICE_USER ??= 'test@example.com';
process.env.FRONTEND_URL ??= 'http://localhost:3000';

const updateUserRoleMock = vi.fn();
const deleteUserMock = vi.fn();
const updateProfileMock = vi.fn();
const listUsersMock = vi.fn();

vi.mock('./update-user-role/usecase', () => ({
  updateUserRole: (...args: unknown[]) => updateUserRoleMock(...args),
}));

vi.mock('./delete-user/usecase', () => ({
  deleteUser: (...args: unknown[]) => deleteUserMock(...args),
}));

vi.mock('./update-profile/usecase', () => ({
  updateProfile: (...args: unknown[]) => updateProfileMock(...args),
}));

vi.mock('./list-users/usecase', () => ({
  listUsers: (...args: unknown[]) => listUsersMock(...args),
}));

const insertInvitationRowMock = vi.fn();
const selectInviterNameMock = vi.fn();
const sendMailMock = vi.fn();
const makeInvitationMailTxtMock = vi.fn();

vi.mock('./invite-user/drizzle-repository', () => ({
  insertInvitationRow: (...args: unknown[]) => insertInvitationRowMock(...args),
  selectInviterName: (...args: unknown[]) => selectInviterNameMock(...args),
}));

vi.mock('~/server/mail/send-mail', () => ({
  sendMail: (...args: unknown[]) => sendMailMock(...args),
}));

vi.mock('./lib/make-invite-mail-text', () => ({
  makeInvitationMailTxt: (...args: unknown[]) =>
    makeInvitationMailTxtMock(...args),
}));

vi.mock('./lib/generate-invite-code', () => ({
  generateInviteCode: () => 'test-invite-code',
}));

async function buildAppWithFacilityCode(
  facilityCode: string,
  userId = 'user-1',
  facilityName = 'FAC001施設',
) {
  const { default: settingsRouter } = await import('./router');

  const { errorHandler } = await import('~/server/v2/lib/error-handler');
  const app = new Hono<{ Variables: Variables }>()
    .use('*', async (c, next) => {
      c.set('facilityCode', facilityCode);
      c.set('facilityName', facilityName);
      c.set('userId', userId);
      c.set('userRole', 'admin');
      await next();
    })
    .route('/settings', settingsRouter)
    .onError(errorHandler);

  return app;
}

describe('settings router: PUT /role', () => {
  const validBody = {
    targetUserId: 'user-1',
    newUserRole: 'admin',
  };

  beforeEach(() => {
    vi.resetModules();
    updateUserRoleMock.mockReset();
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  it('バリデーション成功・DB正常応答の場合、204を返す', async () => {
    updateUserRoleMock.mockResolvedValue({
      userId: 'user-1',
      userRole: 'admin',
    });

    const app = await buildAppWithFacilityCode('FAC001');
    const res = await app.request('/settings/role', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(validBody),
    });

    expect(res.status).toBe(204);
    expect(updateUserRoleMock).toHaveBeenCalledWith(
      expect.objectContaining({
        targetUserId: 'user-1',
        newUserRole: 'admin',
        facilityCode: 'FAC001',
      }),
    );
  });

  it('該当するレコードが無い場合、404になる', async () => {
    updateUserRoleMock.mockResolvedValue(undefined);

    const app = await buildAppWithFacilityCode('FAC001');
    const res = await app.request('/settings/role', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(validBody),
    });

    expect(res.status).toBe(404);
  });

  it('DBエラーの場合、500になる', async () => {
    updateUserRoleMock.mockRejectedValue(new Error('DB接続エラー'));

    const app = await buildAppWithFacilityCode('FAC001');
    const res = await app.request('/settings/role', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(validBody),
    });

    expect(res.status).toBe(500);
  });

  it('targetUserIdが無い場合、400になる', async () => {
    const app = await buildAppWithFacilityCode('FAC001');
    const res = await app.request('/settings/role', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ newUserRole: 'admin' }),
    });

    expect(res.status).toBe(400);
    expect(updateUserRoleMock).not.toHaveBeenCalled();
  });

  it('newUserRoleが許可された値でない場合、400になる', async () => {
    const app = await buildAppWithFacilityCode('FAC001');
    const res = await app.request('/settings/role', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ targetUserId: 'user-1', newUserRole: 'owner' }),
    });

    expect(res.status).toBe(400);
    expect(updateUserRoleMock).not.toHaveBeenCalled();
  });
});

describe('settings router: DELETE /user', () => {
  const validBody = {
    targetUserId: 'user-1',
  };

  beforeEach(() => {
    vi.resetModules();
    deleteUserMock.mockReset();
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  it.each([
    'hard',
    'soft',
  ] as const)('削除方式が%sの場合、200でdeleteTypeを返す', async (deleteType) => {
    deleteUserMock.mockResolvedValue({ deleteType });

    const app = await buildAppWithFacilityCode('FAC001');
    const res = await app.request('/settings/user', {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(validBody),
    });

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ deleteType });
    expect(deleteUserMock).toHaveBeenCalledWith(
      expect.objectContaining({
        targetUserId: 'user-1',
        facilityCode: 'FAC001',
      }),
    );
  });

  it('該当するレコードが無い場合、404になる', async () => {
    deleteUserMock.mockResolvedValue(undefined);

    const app = await buildAppWithFacilityCode('FAC001');
    const res = await app.request('/settings/user', {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(validBody),
    });

    expect(res.status).toBe(404);
  });

  it('DBエラーの場合、500になる', async () => {
    deleteUserMock.mockRejectedValue(new Error('DB接続エラー'));

    const app = await buildAppWithFacilityCode('FAC001');
    const res = await app.request('/settings/user', {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(validBody),
    });

    expect(res.status).toBe(500);
  });

  it('targetUserIdが無い場合、400になる', async () => {
    const app = await buildAppWithFacilityCode('FAC001');
    const res = await app.request('/settings/user', {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({}),
    });

    expect(res.status).toBe(400);
    expect(deleteUserMock).not.toHaveBeenCalled();
  });
});

describe('settings router: PATCH /user-data', () => {
  const validBody = {
    userName: '山田太郎',
    userEmail: 'yamada@example.com',
  };

  beforeEach(() => {
    vi.resetModules();
    updateProfileMock.mockReset();
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  it('バリデーション成功・DB正常応答の場合、204を返す', async () => {
    updateProfileMock.mockResolvedValue({
      userName: '山田太郎',
      userEmail: 'yamada@example.com',
    });

    const app = await buildAppWithFacilityCode('FAC001', 'user-1');
    const res = await app.request('/settings/user-data', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(validBody),
    });

    expect(res.status).toBe(204);
    expect(updateProfileMock).toHaveBeenCalledWith(
      expect.objectContaining({
        userId: 'user-1',
        facilityCode: 'FAC001',
        userName: '山田太郎',
        userEmail: 'yamada@example.com',
      }),
    );
  });

  it('該当するレコードが無い場合、404になる', async () => {
    updateProfileMock.mockResolvedValue(undefined);

    const app = await buildAppWithFacilityCode('FAC001');
    const res = await app.request('/settings/user-data', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(validBody),
    });

    expect(res.status).toBe(404);
  });

  it('メールアドレスの一意制約違反（23505）の場合、409になる', async () => {
    const pgError = new DatabaseError(
      'duplicate key value violates unique constraint',
      0,
      'error',
    );
    pgError.code = '23505';
    updateProfileMock.mockRejectedValue(
      new DrizzleQueryError('update users...', [], pgError),
    );

    const app = await buildAppWithFacilityCode('FAC001');
    const res = await app.request('/settings/user-data', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(validBody),
    });

    expect(res.status).toBe(409);
  });

  it('その他のDBエラーの場合、500になる', async () => {
    updateProfileMock.mockRejectedValue(new Error('DB接続エラー'));

    const app = await buildAppWithFacilityCode('FAC001');
    const res = await app.request('/settings/user-data', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(validBody),
    });

    expect(res.status).toBe(500);
  });

  it('userNameが無い場合、400になる', async () => {
    const app = await buildAppWithFacilityCode('FAC001');
    const res = await app.request('/settings/user-data', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ userEmail: 'yamada@example.com' }),
    });

    expect(res.status).toBe(400);
    expect(updateProfileMock).not.toHaveBeenCalled();
  });

  it('userEmailが無い場合、400になる', async () => {
    const app = await buildAppWithFacilityCode('FAC001');
    const res = await app.request('/settings/user-data', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ userName: '山田太郎' }),
    });

    expect(res.status).toBe(400);
    expect(updateProfileMock).not.toHaveBeenCalled();
  });
});

describe('settings router: POST /users', () => {
  beforeEach(() => {
    vi.resetModules();
    listUsersMock.mockReset();
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  it('バリデーション成功・DB正常応答の場合、200でitems・totalを返す', async () => {
    listUsersMock.mockResolvedValue({
      items: [{ userId: 'user-1', userName: '山田太郎', userRole: 'admin' }],
      total: 1,
    });

    const app = await buildAppWithFacilityCode('FAC001');
    const res = await app.request('/settings/users', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ page: 1, itemsPerPage: 10 }),
    });

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({
      items: [{ userId: 'user-1', userName: '山田太郎', userRole: 'admin' }],
      total: 1,
    });
    expect(listUsersMock).toHaveBeenCalledWith(
      expect.objectContaining({
        facilityCode: 'FAC001',
        page: 1,
        itemsPerPage: 10,
        sortRow: 'userName',
        sortOrder: 'asc',
      }),
    );
  });

  it('権限（userRole）の降順で並べ替えを指定した場合、そのままlistUsersへ渡す', async () => {
    listUsersMock.mockResolvedValue({ items: [], total: 0 });

    const app = await buildAppWithFacilityCode('FAC001');
    const res = await app.request('/settings/users', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ sortRow: 'userRole', sortOrder: 'desc' }),
    });

    expect(res.status).toBe(200);
    expect(listUsersMock).toHaveBeenCalledWith(
      expect.objectContaining({ sortRow: 'userRole', sortOrder: 'desc' }),
    );
  });

  it('不正なsortRow・sortOrderの場合、デフォルト値にフォールバックする', async () => {
    listUsersMock.mockResolvedValue({ items: [], total: 0 });

    const app = await buildAppWithFacilityCode('FAC001');
    const res = await app.request('/settings/users', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ sortRow: 'invalidKey', sortOrder: 'invalid' }),
    });

    expect(res.status).toBe(200);
    expect(listUsersMock).toHaveBeenCalledWith(
      expect.objectContaining({
        sortRow: 'userName',
        sortOrder: 'asc',
      }),
    );
  });

  it('DBエラーの場合、500になる', async () => {
    listUsersMock.mockRejectedValue(new Error('DB接続エラー'));

    const app = await buildAppWithFacilityCode('FAC001');
    const res = await app.request('/settings/users', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({}),
    });

    expect(res.status).toBe(500);
  });
});

describe('settings router: POST /invitations', () => {
  const validBody = {
    email: 'invitee@example.com',
    userRole: 'general',
  };

  beforeEach(() => {
    vi.resetModules();
    insertInvitationRowMock.mockReset();
    selectInviterNameMock.mockReset();
    selectInviterNameMock.mockResolvedValue('山田太郎');
    sendMailMock.mockReset();
    makeInvitationMailTxtMock.mockReset();
    makeInvitationMailTxtMock.mockReturnValue({
      text: 'text body',
      html: '<p>html body</p>',
    });
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  it('バリデーション成功・DB書き込み成功・メール送信成功の場合、204を返す', async () => {
    insertInvitationRowMock.mockResolvedValue({
      id: 1,
      inviteCode: 'test-invite-code',
    });
    sendMailMock.mockResolvedValue(undefined);

    const app = await buildAppWithFacilityCode(
      'FAC001',
      'user-1',
      'FAC001施設',
    );
    const res = await app.request('/settings/invitations', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(validBody),
    });

    expect(res.status).toBe(204);
    expect(insertInvitationRowMock).toHaveBeenCalledWith(
      expect.objectContaining({
        email: 'invitee@example.com',
        facilityCode: 'FAC001',
        userRole: 'general',
        invitedByUserId: 'user-1',
        inviteCode: 'test-invite-code',
      }),
    );
    expect(makeInvitationMailTxtMock).toHaveBeenCalledWith(
      expect.objectContaining({
        facilityName: 'FAC001施設',
        invitedByUserName: '山田太郎',
        inviteCode: 'test-invite-code',
      }),
    );
    expect(sendMailMock).toHaveBeenCalledWith(
      'invitee@example.com',
      expect.any(String),
      'text body',
      '<p>html body</p>',
    );
  });

  it('DB書き込みが失敗した場合、500になりメール送信は呼ばれない', async () => {
    insertInvitationRowMock.mockRejectedValue(new Error('DB接続エラー'));

    const app = await buildAppWithFacilityCode('FAC001');
    const res = await app.request('/settings/invitations', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(validBody),
    });

    expect(res.status).toBe(500);
    expect(sendMailMock).not.toHaveBeenCalled();
  });

  it('メール送信が失敗した場合、500になる', async () => {
    insertInvitationRowMock.mockResolvedValue({
      id: 1,
      inviteCode: 'test-invite-code',
    });
    sendMailMock.mockRejectedValue(new Error('メール送信エラー'));

    const app = await buildAppWithFacilityCode('FAC001');
    const res = await app.request('/settings/invitations', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(validBody),
    });

    expect(res.status).toBe(500);
  });

  it('招待者のIDはトークンのuserId、名前はDBの値を使う', async () => {
    insertInvitationRowMock.mockResolvedValue({
      id: 1,
      inviteCode: 'test-invite-code',
    });
    sendMailMock.mockResolvedValue(undefined);

    const app = await buildAppWithFacilityCode('FAC001', 'user-1');
    const res = await app.request('/settings/invitations', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(validBody),
    });

    expect(res.status).toBe(204);
    expect(selectInviterNameMock).toHaveBeenCalledWith({
      userId: 'user-1',
      facilityCode: 'FAC001',
    });
    expect(insertInvitationRowMock).toHaveBeenCalledWith(
      expect.objectContaining({ invitedByUserId: 'user-1' }),
    );
    expect(makeInvitationMailTxtMock).toHaveBeenCalledWith(
      expect.objectContaining({ invitedByUserName: '山田太郎' }),
    );
  });

  it.each([
    ['invitedByUserId', 'other-user'],
    ['invitedByUserName', 'なりすまし'],
  ])('bodyに%sが含まれる場合、400になり何もしない', async (key, value) => {
    const app = await buildAppWithFacilityCode('FAC001');
    const res = await app.request('/settings/invitations', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...validBody, [key]: value }),
    });

    expect(res.status).toBe(400);
    expect(selectInviterNameMock).not.toHaveBeenCalled();
    expect(insertInvitationRowMock).not.toHaveBeenCalled();
    expect(sendMailMock).not.toHaveBeenCalled();
  });

  it('招待者の名前が取得できない場合、500になり招待レコードは作らない', async () => {
    selectInviterNameMock.mockResolvedValue(undefined);

    const app = await buildAppWithFacilityCode('FAC001');
    const res = await app.request('/settings/invitations', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(validBody),
    });

    expect(res.status).toBe(500);
    expect(insertInvitationRowMock).not.toHaveBeenCalled();
    expect(sendMailMock).not.toHaveBeenCalled();
  });

  it('招待者の名前の取得でDBエラーの場合、500になり招待レコードは作らない', async () => {
    selectInviterNameMock.mockRejectedValue(new Error('DB接続エラー'));

    const app = await buildAppWithFacilityCode('FAC001');
    const res = await app.request('/settings/invitations', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(validBody),
    });

    expect(res.status).toBe(500);
    expect(insertInvitationRowMock).not.toHaveBeenCalled();
    expect(sendMailMock).not.toHaveBeenCalled();
  });

  it('emailが無い場合、400になる', async () => {
    const app = await buildAppWithFacilityCode('FAC001');
    const res = await app.request('/settings/invitations', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ userRole: 'general' }),
    });

    expect(res.status).toBe(400);
    expect(insertInvitationRowMock).not.toHaveBeenCalled();
  });

  it.each([
    'admin',
    'general',
  ])('userRoleが%sの場合、その権限で招待を保存する', async (userRole) => {
    insertInvitationRowMock.mockResolvedValue({
      id: 1,
      inviteCode: 'test-invite-code',
    });
    sendMailMock.mockResolvedValue(undefined);

    const app = await buildAppWithFacilityCode('FAC001');
    const res = await app.request('/settings/invitations', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...validBody, userRole }),
    });

    expect(res.status).toBe(204);
    expect(insertInvitationRowMock).toHaveBeenCalledWith(
      expect.objectContaining({ userRole }),
    );
  });

  it.each([
    ['無い', undefined],
    ['決まった値以外の', 'owner'],
  ])('userRoleが%s場合、400になり何もしない', async (_, userRole) => {
    const app = await buildAppWithFacilityCode('FAC001');
    const res = await app.request('/settings/invitations', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...validBody, userRole }),
    });

    expect(res.status).toBe(400);
    expect(selectInviterNameMock).not.toHaveBeenCalled();
    expect(insertInvitationRowMock).not.toHaveBeenCalled();
    expect(sendMailMock).not.toHaveBeenCalled();
  });
});
