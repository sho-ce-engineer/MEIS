import { beforeEach, describe, expect, it, vi } from 'vitest';
import { updateProfile } from './usecase';

const { hashMock, updateProfileRowMock } = vi.hoisted(() => ({
  hashMock: vi.fn(),
  updateProfileRowMock: vi.fn(),
}));

vi.mock('bcryptjs', () => ({ default: { hash: hashMock } }));

vi.mock('./drizzle-repository', () => ({
  updateProfileRow: updateProfileRowMock,
}));

const baseParams = {
  userId: 'user-1',
  facilityCode: 'FAC001',
  userName: '山田太郎',
  userEmail: 'yamada@example.com',
};

beforeEach(() => {
  vi.resetAllMocks();
});

describe('updateProfile', () => {
  it('passwordを指定した場合、ハッシュ化した値だけを保存に渡し、更新後の行を返す', async () => {
    const updatedRow = {
      userName: '山田太郎',
      userEmail: 'yamada@example.com',
    };
    hashMock.mockResolvedValue('hashed-password');
    updateProfileRowMock.mockResolvedValue(updatedRow);

    await expect(
      updateProfile({ ...baseParams, password: 'newpassword' }),
    ).resolves.toEqual(updatedRow);
    expect(hashMock).toHaveBeenCalledWith('newpassword', 10);
    expect(updateProfileRowMock).toHaveBeenCalledWith({
      ...baseParams,
      hashedPassword: 'hashed-password',
    });
  });

  it.each([
    undefined,
    '',
  ])('passwordが%oの場合、ハッシュ化せず、パスワードを変えない', async (password) => {
    await updateProfile({ ...baseParams, password });

    expect(hashMock).not.toHaveBeenCalled();
    expect(updateProfileRowMock).toHaveBeenCalledWith({
      ...baseParams,
      hashedPassword: undefined,
    });
  });

  it('該当行が無い場合、undefinedを返す', async () => {
    updateProfileRowMock.mockResolvedValue(undefined);

    await expect(updateProfile(baseParams)).resolves.toBeUndefined();
  });

  it('DBクエリが失敗した場合、エラーをそのまま伝播する', async () => {
    updateProfileRowMock.mockRejectedValue(new Error('DB接続エラー'));

    await expect(updateProfile(baseParams)).rejects.toThrow('DB接続エラー');
  });
});
