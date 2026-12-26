import { and, eq, isNull } from 'drizzle-orm';
import { getDb } from '~/server/db';
import { invitations, users } from '~/server/db/schema';

export interface SelectInviterNameParams {
  userId: string;
  facilityCode: string;
}

export const selectInviterName = async ({
  userId,
  facilityCode,
}: SelectInviterNameParams) => {
  const [inviter] = await getDb()
    .select({ userName: users.userName })
    .from(users)
    .where(
      and(
        eq(users.userId, userId),
        eq(users.facilityCode, facilityCode),
        isNull(users.deletedAt),
      ),
    );

  return inviter?.userName;
};

export interface InsertInvitationRowParams {
  email: string;
  facilityCode: string;
  userRole: string;
  invitedByUserId: string;
  inviteCode: string;
}

export const insertInvitationRow = async ({
  email,
  facilityCode,
  userRole,
  invitedByUserId,
  inviteCode,
}: InsertInvitationRowParams) => {
  const expiresAt = new Date(
    Date.now() + 1000 * 60 * 60 * 24 * 7,
  ).toISOString(); // 7日間有効

  const [rows] = await getDb()
    .insert(invitations)
    .values({
      email,
      facilityCode,
      userRole,
      invitedByUserId,
      inviteCode,
      expiresAt,
    })
    .returning();

  return rows;
};
