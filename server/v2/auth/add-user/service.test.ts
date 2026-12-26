import bcrypt from 'bcryptjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const selectMock = vi.fn();
const insertMock = vi.fn();
const updateMock = vi.fn();
const transactionMock = vi.fn();

const UUID_V4 =
  /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

vi.mock('~/server/db', () => ({
  getDb: () => ({
    select: (...args: unknown[]) => selectMock(...args),
    transaction: (...args: unknown[]) => transactionMock(...args),
  }),
}));

const tx = {
  insert: (...args: unknown[]) => insertMock(...args),
  update: (...args: unknown[]) => updateMock(...args),
};

beforeEach(() => {
  transactionMock.mockImplementation(
    async (callback: (transaction: typeof tx) => Promise<unknown>) =>
      callback(tx),
  );
});

afterEach(() => {
  vi.clearAllMocks();
});

describe('getUserByEmail', () => {
  const mockSelectResult = (result: Promise<unknown>) => {
    const whereMock = vi.fn().mockReturnValue(result);
    const fromMock = vi.fn().mockReturnValue({ where: whereMock });
    selectMock.mockReturnValue({ from: fromMock });
  };

  it('同じメールアドレスのユーザーがいる場合、そのuserIdを返す', async () => {
    mockSelectResult(Promise.resolve([{ userId: 'FAC00120260101090000' }]));

    const { getUserByEmail } = await import('./service');

    await expect(getUserByEmail({ email: 'test@test.com' })).resolves.toEqual({
      userId: 'FAC00120260101090000',
    });
  });

  it('同じメールアドレスのユーザーがいない場合、undefinedを返す', async () => {
    mockSelectResult(Promise.resolve([]));

    const { getUserByEmail } = await import('./service');

    await expect(
      getUserByEmail({ email: 'new@test.com' }),
    ).resolves.toBeUndefined();
  });

  it('DBクエリが失敗した場合、エラーをそのまま伝播する', async () => {
    mockSelectResult(Promise.reject(new Error('DB接続エラー')));

    const { getUserByEmail } = await import('./service');

    await expect(getUserByEmail({ email: 'test@test.com' })).rejects.toThrow(
      'DB接続エラー',
    );
  });
});

describe('getInvitation', () => {
  const mockSelectResult = (result: Promise<unknown>) => {
    const whereMock = vi.fn().mockReturnValue(result);
    const leftJoinMock = vi.fn().mockReturnValue({ where: whereMock });
    const fromMock = vi.fn().mockReturnValue({ leftJoin: leftJoinMock });
    selectMock.mockReturnValue({ from: fromMock });
  };

  it('招待コードが存在する場合、施設名を含む招待情報を返す', async () => {
    const row = {
      email: 'invitee@test.com',
      facilityCode: 'FAC001',
      userRole: 'admin',
      expiresAt: '2026-10-03 06:00:00+00',
      facilityName: 'テスト病院',
    };
    mockSelectResult(Promise.resolve([row]));

    const { getInvitation } = await import('./service');

    await expect(getInvitation({ inviteCode: 'code-1' })).resolves.toEqual(row);
  });

  it('招待コードが存在しない場合、undefinedを返す', async () => {
    mockSelectResult(Promise.resolve([]));

    const { getInvitation } = await import('./service');

    await expect(
      getInvitation({ inviteCode: 'unknown' }),
    ).resolves.toBeUndefined();
  });

  it('DBクエリが失敗した場合、エラーをそのまま伝播する', async () => {
    mockSelectResult(Promise.reject(new Error('DB接続エラー')));

    const { getInvitation } = await import('./service');

    await expect(getInvitation({ inviteCode: 'code-1' })).rejects.toThrow(
      'DB接続エラー',
    );
  });
});

const mockInsert = (returning: () => Promise<unknown>) => {
  const valuesMock = vi.fn().mockImplementation(() =>
    // 施設のINSERTはvaluesをそのままawaitし、ユーザーのINSERTはreturningまで呼ぶ
    Object.assign(Promise.resolve(undefined), {
      returning,
    }),
  );
  insertMock.mockReturnValue({ values: valuesMock });
  return valuesMock;
};

const mockUpdate = (update: () => Promise<unknown>) => {
  const whereMock = vi.fn().mockImplementation(update);
  const setMock = vi.fn().mockReturnValue({ where: whereMock });
  updateMock.mockReturnValue({ set: setMock });
  return { setMock, whereMock };
};

const returnedUser = {
  userId: 'user-1',
  userEmail: 'new@test.com',
  userName: '山田太郎',
  facilityCode: 'FAC001',
  userRole: 'admin',
};

describe('addUserWithFacility', () => {
  const params = {
    userEmail: 'new@test.com',
    password: 'plain-password',
    userName: '山田太郎',
    facilityName: 'てすと',
  };

  it('施設コードとユーザーIDをUUIDで発行し、同じ施設コードで施設とadminユーザーをINSERTする', async () => {
    const valuesMock = mockInsert(() => Promise.resolve([returnedUser]));

    const { addUserWithFacility } = await import('./service');
    await expect(addUserWithFacility(params)).resolves.toEqual(returnedUser);

    const facility = valuesMock.mock.calls[0]?.[0];
    const user = valuesMock.mock.calls[1]?.[0];
    expect(facility).toEqual({
      facilityCode: expect.stringMatching(UUID_V4),
      facilityName: 'てすと',
    });
    expect(user).toEqual(
      expect.objectContaining({
        userId: expect.stringMatching(UUID_V4),
        userEmail: 'new@test.com',
        userName: '山田太郎',
        facilityCode: facility.facilityCode,
        userRole: 'admin',
      }),
    );
    expect(transactionMock).toHaveBeenCalledTimes(1);
  });

  it('施設コードは登録のたびに新しく発行する', async () => {
    const valuesMock = mockInsert(() => Promise.resolve([returnedUser]));

    const { addUserWithFacility } = await import('./service');
    await addUserWithFacility(params);
    await addUserWithFacility(params);

    expect(valuesMock.mock.calls[0]?.[0].facilityCode).not.toBe(
      valuesMock.mock.calls[2]?.[0].facilityCode,
    );
  });

  it('パスワードはbcryptでハッシュ化してINSERTする', async () => {
    const valuesMock = mockInsert(() => Promise.resolve([returnedUser]));

    const { addUserWithFacility } = await import('./service');
    await addUserWithFacility(params);

    const { password } = valuesMock.mock.calls[1]?.[0] ?? {};
    expect(password).toMatch(/^\$2b\$10\$/);
    await expect(bcrypt.compare('plain-password', password)).resolves.toBe(
      true,
    );
  });

  it('ユーザーのINSERTが失敗した場合、エラーをそのまま伝播する', async () => {
    mockInsert(() => Promise.reject(new Error('DB接続エラー')));

    const { addUserWithFacility } = await import('./service');

    await expect(addUserWithFacility(params)).rejects.toThrow('DB接続エラー');
  });

  it('INSERTしたユーザーが返らない場合、エラーにする', async () => {
    mockInsert(() => Promise.resolve([]));

    const { addUserWithFacility } = await import('./service');

    await expect(addUserWithFacility(params)).rejects.toThrow(
      'Inserted user was not returned',
    );
  });
});

describe('addInvitedUser', () => {
  const params = {
    userEmail: 'new@test.com',
    password: 'plain-password',
    userName: '山田太郎',
    facilityCode: 'FAC001',
    userRole: 'general',
    inviteCode: 'code-1',
  };

  it('招待の施設とロールでユーザーをINSERTし、同じトランザクションで招待コードを使用済みにする', async () => {
    const valuesMock = mockInsert(() => Promise.resolve([returnedUser]));
    const { setMock, whereMock } = mockUpdate(() => Promise.resolve(undefined));

    const { addInvitedUser } = await import('./service');
    await expect(addInvitedUser(params)).resolves.toEqual(returnedUser);

    expect(valuesMock).toHaveBeenCalledTimes(1);
    expect(valuesMock).toHaveBeenCalledWith(
      expect.objectContaining({
        userId: expect.stringMatching(UUID_V4),
        facilityCode: 'FAC001',
        userRole: 'general',
      }),
    );
    expect(setMock).toHaveBeenCalledWith({ inviteCode: expect.anything() });
    expect(whereMock).toHaveBeenCalledTimes(1);
    expect(transactionMock).toHaveBeenCalledTimes(1);
  });

  it('招待コードの更新が失敗した場合、エラーをそのまま伝播する', async () => {
    mockInsert(() => Promise.resolve([returnedUser]));
    mockUpdate(() => Promise.reject(new Error('DB接続エラー')));

    const { addInvitedUser } = await import('./service');

    await expect(addInvitedUser(params)).rejects.toThrow('DB接続エラー');
  });
});
