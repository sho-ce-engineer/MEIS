import { beforeEach, describe, expect, it, vi } from 'vitest';
import { updateUserRoleRow } from './drizzle-repository';
import { updateUserRole } from './usecase';

vi.mock('./drizzle-repository');

const baseParams = {
  facilityCode: 'FAC001',
  targetUserId: 'user-1',
  newUserRole: 'admin',
};

beforeEach(() => {
  vi.resetAllMocks();
});

describe('updateUserRole', () => {
  it('対象のユーザーと新しい権限を渡して更新する', async () => {
    await updateUserRole(baseParams);

    expect(updateUserRoleRow).toHaveBeenCalledWith(baseParams);
  });

  it('該当行が無い場合、undefinedを返す', async () => {
    vi.mocked(updateUserRoleRow).mockResolvedValue(undefined);

    await expect(updateUserRole(baseParams)).resolves.toBeUndefined();
  });

  it('DBクエリが失敗した場合、エラーをそのまま伝播する', async () => {
    vi.mocked(updateUserRoleRow).mockRejectedValue(new Error('DB接続エラー'));

    await expect(updateUserRole(baseParams)).rejects.toThrow('DB接続エラー');
  });
});
