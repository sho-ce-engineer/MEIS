import { beforeEach, describe, expect, it, vi } from 'vitest';
import { updateProfile } from './usecase';

const { compareMock, hashMock, selectPasswordHashMock, updateProfileRowMock } =
  vi.hoisted(() => ({
    compareMock: vi.fn(),
    hashMock: vi.fn(),
    selectPasswordHashMock: vi.fn(),
    updateProfileRowMock: vi.fn(),
  }));

vi.mock('bcryptjs', () => ({
  default: { compare: compareMock, hash: hashMock },
}));

vi.mock('./drizzle-repository', () => ({
  selectPasswordHash: selectPasswordHashMock,
  updateProfileRow: updateProfileRowMock,
}));

const key = { userId: 'user-1', facilityCode: 'FAC001' };
const baseParams = {
  ...key,
  currentPassword: 'current',
  userName: '山田太郎',
};
const updated = { userName: '山田太郎', userEmail: 'yamada@example.com' };

beforeEach(() => {
  vi.resetAllMocks();
  selectPasswordHashMock.mockResolvedValue('current-hash');
  compareMock.mockResolvedValue(true);
  updateProfileRowMock.mockResolvedValue(updated);
});

describe('updateProfile', () => {
  it('今のパスワードが合えば、渡された項目だけを保存に渡し、更新後の行を返す', async () => {
    await expect(updateProfile(baseParams)).resolves.toEqual(updated);

    expect(selectPasswordHashMock).toHaveBeenCalledWith(key);
    expect(compareMock).toHaveBeenCalledWith('current', 'current-hash');
    expect(hashMock).not.toHaveBeenCalled();
    expect(updateProfileRowMock).toHaveBeenCalledWith({
      ...key,
      userName: '山田太郎',
      userEmail: undefined,
      hashedPassword: undefined,
    });
  });

  it('passwordを指定した場合、ハッシュ化した値だけを保存に渡す', async () => {
    hashMock.mockResolvedValue('new-hash');

    await updateProfile({
      ...key,
      currentPassword: 'current',
      password: 'newpassword',
    });

    expect(hashMock).toHaveBeenCalledWith('newpassword', 10);
    expect(updateProfileRowMock).toHaveBeenCalledWith({
      ...key,
      userName: undefined,
      userEmail: undefined,
      hashedPassword: 'new-hash',
    });
  });

  it('今のパスワードが違う場合、CURRENT_PASSWORD_INCORRECTになり保存しない', async () => {
    compareMock.mockResolvedValue(false);

    await expect(updateProfile(baseParams)).rejects.toMatchObject({
      apiError: { code: 'CURRENT_PASSWORD_INCORRECT' },
    });
    expect(updateProfileRowMock).not.toHaveBeenCalled();
  });

  it('本人の行が無い場合、NOT_FOUNDになり保存しない', async () => {
    selectPasswordHashMock.mockResolvedValue(undefined);

    await expect(updateProfile(baseParams)).rejects.toMatchObject({
      apiError: { code: 'NOT_FOUND' },
    });
    expect(updateProfileRowMock).not.toHaveBeenCalled();
  });

  it('確認のあとに本人の行が無くなった場合、NOT_FOUND', async () => {
    updateProfileRowMock.mockResolvedValue(undefined);

    await expect(updateProfile(baseParams)).rejects.toMatchObject({
      apiError: { code: 'NOT_FOUND' },
    });
  });

  it('DBクエリが失敗した場合、エラーをそのまま伝播する', async () => {
    updateProfileRowMock.mockRejectedValue(new Error('DB接続エラー'));

    await expect(updateProfile(baseParams)).rejects.toThrow('DB接続エラー');
  });
});
