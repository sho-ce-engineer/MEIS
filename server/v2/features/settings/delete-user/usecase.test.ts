import { beforeEach, describe, expect, it, vi } from 'vitest';
import { deleteUserRow } from './drizzle-repository';
import { deleteUser } from './usecase';

vi.mock('./drizzle-repository');

const baseParams = {
  facilityCode: 'FAC001',
  targetUserId: 'user-1',
};

beforeEach(() => {
  vi.resetAllMocks();
});

describe('deleteUser', () => {
  it.each([
    'hard',
    'soft',
  ] as const)('削除方式が%sの場合、そのまま返す', async (deleteType) => {
    vi.mocked(deleteUserRow).mockResolvedValue({ deleteType });

    await expect(deleteUser(baseParams)).resolves.toEqual({ deleteType });
    expect(deleteUserRow).toHaveBeenCalledWith(baseParams);
  });

  it('対象ユーザーがいない場合、undefinedを返す', async () => {
    vi.mocked(deleteUserRow).mockResolvedValue(undefined);

    await expect(deleteUser(baseParams)).resolves.toBeUndefined();
  });

  it('DBクエリが失敗した場合、エラーをそのまま伝播する', async () => {
    vi.mocked(deleteUserRow).mockRejectedValue(new Error('DB接続エラー'));

    await expect(deleteUser(baseParams)).rejects.toThrow('DB接続エラー');
  });
});
