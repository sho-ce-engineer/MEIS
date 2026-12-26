import { beforeEach, describe, expect, it, vi } from 'vitest';
import { updateUserRole } from './usecase';

const { updateUserRoleRowMock } = vi.hoisted(() => ({
  updateUserRoleRowMock: vi.fn(),
}));

vi.mock('./drizzle-repository', () => ({
  updateUserRoleRow: updateUserRoleRowMock,
}));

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

    expect(updateUserRoleRowMock).toHaveBeenCalledWith(baseParams);
  });

  it('該当行が無い場合、undefinedを返す', async () => {
    updateUserRoleRowMock.mockResolvedValue(undefined);

    await expect(updateUserRole(baseParams)).resolves.toBeUndefined();
  });

  it('DBクエリが失敗した場合、エラーをそのまま伝播する', async () => {
    updateUserRoleRowMock.mockRejectedValue(new Error('DB接続エラー'));

    await expect(updateUserRole(baseParams)).rejects.toThrow('DB接続エラー');
  });
});
