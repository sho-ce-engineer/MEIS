import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { UpdateUserRoleRowParams } from './drizzle-repository';
import { updateUserRole } from './usecase';

const { updateUserRoleRowMock } = vi.hoisted(() => ({
  updateUserRoleRowMock: vi.fn(),
}));

vi.mock('./drizzle-repository', () => ({
  updateUserRoleRow: updateUserRoleRowMock,
}));

const demotion = {
  facilityCode: 'FAC001',
  userId: 'user-1',
  userRole: 'general',
} as const;
const updated = { userId: 'user-1', userName: '山田', userRole: 'general' };

const setAdmins = (adminUserIds: string[]) =>
  updateUserRoleRowMock.mockImplementation(
    async ({ assertUpdatable }: UpdateUserRoleRowParams) => {
      assertUpdatable(adminUserIds);
      return updated;
    },
  );

beforeEach(() => {
  vi.resetAllMocks();
});

describe('updateUserRole', () => {
  it('ほかに管理者がいれば、管理者を一般にできる', async () => {
    setAdmins(['user-1', 'user-2']);

    await expect(updateUserRole(demotion)).resolves.toEqual(updated);
    expect(updateUserRoleRowMock).toHaveBeenCalledWith(
      expect.objectContaining(demotion),
    );
  });

  it('最後の管理者を一般にしようとすると、LAST_ADMIN', async () => {
    setAdmins(['user-1']);

    await expect(updateUserRole(demotion)).rejects.toMatchObject({
      apiError: { code: 'LAST_ADMIN' },
    });
  });

  it.each([
    ['最後の管理者を管理者のままにする', ['user-1'], 'admin'],
    ['管理者が1人の施設で、別のメンバーを一般にする', ['user-2'], 'general'],
  ] as const)('%s操作は受け付ける', async (_, admins, userRole) => {
    setAdmins([...admins]);

    await expect(updateUserRole({ ...demotion, userRole })).resolves.toEqual(
      updated,
    );
  });

  it('該当行が無い場合、NOT_FOUND', async () => {
    updateUserRoleRowMock.mockResolvedValue(undefined);

    await expect(updateUserRole(demotion)).rejects.toMatchObject({
      apiError: { code: 'NOT_FOUND' },
    });
  });

  it('DBクエリが失敗した場合、エラーをそのまま伝播する', async () => {
    updateUserRoleRowMock.mockRejectedValue(new Error('DB接続エラー'));

    await expect(updateUserRole(demotion)).rejects.toThrow('DB接続エラー');
  });
});
