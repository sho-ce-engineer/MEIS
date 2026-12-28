import { Hono } from 'hono';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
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

const requestJson = (method: string, body: unknown) => ({
  method,
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify(body),
});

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

describe('settings router: PUT /users/:userId/role', () => {
  beforeEach(() => {
    vi.resetModules();
    updateUserRoleMock.mockReset();
  });

  it('URLのユーザーの権限を変え、200で変更後のメンバーを返す', async () => {
    const member = {
      userId: 'user-2',
      userName: '山田太郎',
      userRole: 'admin',
    };
    updateUserRoleMock.mockResolvedValue(member);

    const app = await buildAppWithFacilityCode('FAC001');
    const res = await app.request(
      '/settings/users/user-2/role',
      requestJson('PUT', { userRole: 'admin' }),
    );

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual(member);
    expect(updateUserRoleMock).toHaveBeenCalledWith({
      facilityCode: 'FAC001',
      userId: 'user-2',
      userRole: 'admin',
    });
  });

  it('予期しないエラーの場合、500でINTERNALを返す', async () => {
    updateUserRoleMock.mockRejectedValue(new Error('DB接続エラー'));

    const app = await buildAppWithFacilityCode('FAC001');
    const res = await app.request(
      '/settings/users/user-2/role',
      requestJson('PUT', { userRole: 'admin' }),
    );

    expect(res.status).toBe(500);
    expect(await res.json()).toEqual({ code: 'INTERNAL' });
  });

  it.each([
    [{}, 'userRole', 'required'],
    [{ userRole: 'owner' }, 'userRole', 'invalid_value'],
    [{ userRole: 'admin', userId: 'user-3' }, 'userId', 'not_allowed'],
  ])('入力が%jの場合、400になり変更しない', async (body, field, reason) => {
    const app = await buildAppWithFacilityCode('FAC001');
    const res = await app.request(
      '/settings/users/user-2/role',
      requestJson('PUT', body),
    );

    expect(res.status).toBe(400);
    expect(await res.json()).toEqual({
      code: 'INVALID_INPUT',
      details: { fields: [{ field, reason }] },
    });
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

describe('settings router: PATCH /profile', () => {
  beforeEach(() => {
    vi.resetModules();
    updateProfileMock.mockReset();
  });

  it('ログイン中の本人の、送った項目だけをusecaseに渡し、200で変更後の情報を返す', async () => {
    const profile = { userName: '山田太郎', userEmail: 'yamada@example.com' };
    updateProfileMock.mockResolvedValue(profile);

    const app = await buildAppWithFacilityCode('FAC001', 'user-1');
    const res = await app.request(
      '/settings/profile',
      requestJson('PATCH', {
        userName: '山田太郎',
        currentPassword: 'current',
      }),
    );

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual(profile);
    expect(updateProfileMock).toHaveBeenCalledWith({
      userId: 'user-1',
      facilityCode: 'FAC001',
      userName: '山田太郎',
      currentPassword: 'current',
    });
  });

  it('予期しないエラーの場合、500でINTERNALを返す', async () => {
    updateProfileMock.mockRejectedValue(new Error('DB接続エラー'));

    const app = await buildAppWithFacilityCode('FAC001');
    const res = await app.request(
      '/settings/profile',
      requestJson('PATCH', { userName: '山田', currentPassword: 'current' }),
    );

    expect(res.status).toBe(500);
    expect(await res.json()).toEqual({ code: 'INTERNAL' });
  });

  it.each([
    [{ userName: '山田' }, [{ field: 'currentPassword', reason: 'required' }]],
    [{ currentPassword: 'current' }, []],
    [
      { currentPassword: 'current', userName: '' },
      [{ field: 'userName', reason: 'required' }],
    ],
    [
      { currentPassword: 'current', userEmail: 'not-an-email' },
      [{ field: 'userEmail', reason: 'invalid_format' }],
    ],
    [
      { currentPassword: 'current', password: 'a'.repeat(7) },
      [{ field: 'password', reason: 'too_small' }],
    ],
    [
      { currentPassword: 'current', password: 'a'.repeat(73) },
      [{ field: 'password', reason: 'too_big' }],
    ],
    [
      { currentPassword: 'current', password: 'パスワード12345' },
      [{ field: 'password', reason: 'invalid_format' }],
    ],
    [
      { currentPassword: 'current', userName: '山田', userRole: 'admin' },
      [{ field: 'userRole', reason: 'not_allowed' }],
    ],
  ])('入力が%jの場合、400になり変更しない', async (body, fields) => {
    const app = await buildAppWithFacilityCode('FAC001');
    const res = await app.request(
      '/settings/profile',
      requestJson('PATCH', body),
    );

    expect(res.status).toBe(400);
    expect(await res.json()).toEqual({
      code: 'INVALID_INPUT',
      details: { fields },
    });
    expect(updateProfileMock).not.toHaveBeenCalled();
  });

  it.each([
    'a'.repeat(8),
    '!~'.repeat(36),
  ])('パスワードが%sの場合、受け付ける', async (password) => {
    updateProfileMock.mockResolvedValue({});

    const app = await buildAppWithFacilityCode('FAC001');
    const res = await app.request(
      '/settings/profile',
      requestJson('PATCH', { password, currentPassword: 'current' }),
    );

    expect(res.status).toBe(200);
  });
});

describe('settings router: GET /users', () => {
  beforeEach(() => {
    vi.resetModules();
    listUsersMock.mockReset();
    listUsersMock.mockResolvedValue({ items: [], total: 0 });
  });

  it('条件を省くと、名前の昇順の1ページ目を10件返す', async () => {
    const result = {
      items: [{ userId: 'user-1', userName: '山田太郎', userRole: 'admin' }],
      total: 1,
    };
    listUsersMock.mockResolvedValue(result);

    const app = await buildAppWithFacilityCode('FAC001');
    const res = await app.request('/settings/users');

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual(result);
    expect(listUsersMock).toHaveBeenCalledWith({
      facilityCode: 'FAC001',
      page: 1,
      itemsPerPage: 10,
      sortBy: 'userName',
      sortOrder: 'asc',
    });
  });

  it('クエリ文字列の条件を、数に直してusecaseに渡す', async () => {
    const app = await buildAppWithFacilityCode('FAC001');
    const res = await app.request(
      '/settings/users?page=2&itemsPerPage=999999&sortBy=userRole&sortOrder=desc',
    );

    expect(res.status).toBe(200);
    expect(listUsersMock).toHaveBeenCalledWith({
      facilityCode: 'FAC001',
      page: 2,
      itemsPerPage: 999999,
      sortBy: 'userRole',
      sortOrder: 'desc',
    });
  });

  it.each([
    ['page=0', 'page', 'too_small'],
    ['page=abc', 'page', 'invalid_type'],
    ['itemsPerPage=0', 'itemsPerPage', 'too_small'],
    ['itemsPerPage=1000000', 'itemsPerPage', 'too_big'],
    ['sortBy=password', 'sortBy', 'invalid_value'],
    ['sortOrder=up', 'sortOrder', 'invalid_value'],
    ['sortRow=userRole', 'sortRow', 'not_allowed'],
  ])('条件が%sの場合、400になる', async (query, field, reason) => {
    const app = await buildAppWithFacilityCode('FAC001');
    const res = await app.request(`/settings/users?${query}`);

    expect(res.status).toBe(400);
    expect(await res.json()).toEqual({
      code: 'INVALID_INPUT',
      details: { fields: [{ field, reason }] },
    });
    expect(listUsersMock).not.toHaveBeenCalled();
  });

  it('予期しないエラーの場合、500でINTERNALを返す', async () => {
    listUsersMock.mockRejectedValue(new Error('DB接続エラー'));

    const app = await buildAppWithFacilityCode('FAC001');
    const res = await app.request('/settings/users');

    expect(res.status).toBe(500);
    expect(await res.json()).toEqual({ code: 'INTERNAL' });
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
