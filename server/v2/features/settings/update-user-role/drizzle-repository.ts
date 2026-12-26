import { and, eq, isNull, sql } from 'drizzle-orm';
import { getDb } from '~/server/db';
import { users } from '~/server/db/schema';

export interface UpdateUserRoleRowParams {
  facilityCode: string;
  targetUserId: string;
  newUserRole: string;
}

export const updateUserRoleRow = async ({
  facilityCode,
  targetUserId,
  newUserRole,
}: UpdateUserRoleRowParams) => {
  const [row] = await getDb()
    .update(users)
    .set({
      userRole: newUserRole,
      updatedAt: sql`CURRENT_TIMESTAMP`,
    })
    .where(
      and(
        eq(users.userId, targetUserId),
        eq(users.facilityCode, facilityCode),
        isNull(users.deletedAt),
      ),
    )
    .returning();
  return row;
};
