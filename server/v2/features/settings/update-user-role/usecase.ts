import { AppError } from '~/server/v2/lib/app-error';
import { updateUserRoleRow } from './drizzle-repository';

export interface UpdateUserRoleParams {
  facilityCode: string;
  userId: string;
  userRole: 'admin' | 'general';
}

export const updateUserRole = async ({
  facilityCode,
  userId,
  userRole,
}: UpdateUserRoleParams) => {
  const user = await updateUserRoleRow({
    facilityCode,
    userId,
    userRole,
    assertUpdatable: (adminUserIds) => {
      const isLastAdmin =
        adminUserIds.length === 1 && adminUserIds[0] === userId;
      if (isLastAdmin && userRole !== 'admin') {
        throw new AppError({ code: 'LAST_ADMIN' });
      }
    },
  });
  if (!user) {
    throw new AppError({ code: 'NOT_FOUND' });
  }

  return user;
};
