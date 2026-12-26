import { and, eq, isNull } from 'drizzle-orm';
import { getDb } from '~/server/db';
import { users } from '~/server/db/schema';

export interface UpdateProfileRowParams {
  userId: string;
  facilityCode: string;
  userName: string;
  userEmail: string;
  /** 渡さなければ、今のパスワードのまま */
  hashedPassword?: string;
}

export const updateProfileRow = async ({
  userId,
  facilityCode,
  userName,
  userEmail,
  hashedPassword,
}: UpdateProfileRowParams) => {
  const [row] = await getDb()
    .update(users)
    .set({
      userName,
      userEmail,
      password: hashedPassword,
    })
    .where(
      and(
        eq(users.userId, userId),
        eq(users.facilityCode, facilityCode),
        isNull(users.deletedAt),
      ),
    )
    .returning({ userName: users.userName, userEmail: users.userEmail });
  return row;
};
