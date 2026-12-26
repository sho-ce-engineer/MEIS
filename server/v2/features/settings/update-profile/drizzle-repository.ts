import { and, eq, isNull, sql } from 'drizzle-orm';
import { DatabaseError, DrizzleQueryError, getDb } from '~/server/db';
import { users } from '~/server/db/schema';
import { AppError } from '~/server/v2/lib/app-error';

interface ProfileKey {
  userId: string;
  facilityCode: string;
}

export interface UpdateProfileRowParams extends ProfileKey {
  /** 以下は、渡さなければ今の値のまま */
  userName?: string;
  userEmail?: string;
  hashedPassword?: string;
}

const isProfileOf = ({ userId, facilityCode }: ProfileKey) =>
  and(
    eq(users.userId, userId),
    eq(users.facilityCode, facilityCode),
    isNull(users.deletedAt),
  );

const isEmailAlreadyUsed = (error: unknown) =>
  error instanceof DrizzleQueryError &&
  error.cause instanceof DatabaseError &&
  error.cause.code === '23505' &&
  error.cause.constraint === 'users_user_email_key';

export const selectPasswordHash = async (key: ProfileKey) => {
  const [row] = await getDb()
    .select({ password: users.password })
    .from(users)
    .where(isProfileOf(key));
  return row?.password;
};

export const updateProfileRow = async ({
  userId,
  facilityCode,
  userName,
  userEmail,
  hashedPassword,
}: UpdateProfileRowParams) => {
  try {
    const [row] = await getDb()
      .update(users)
      .set({
        userName,
        userEmail,
        password: hashedPassword,
        updatedAt: sql`CURRENT_TIMESTAMP`,
      })
      .where(isProfileOf({ userId, facilityCode }))
      .returning({ userName: users.userName, userEmail: users.userEmail });
    return row;
  } catch (error) {
    if (isEmailAlreadyUsed(error)) {
      throw new AppError({ code: 'EMAIL_ALREADY_USED' }, { cause: error });
    }
    throw error;
  }
};
