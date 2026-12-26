import { and, eq, isNull } from 'drizzle-orm';
import { getDb } from '~/server/db';
import { facilities, users } from '~/server/db/schema';

export interface GetSessionUserParams {
  userId: string;
}

export const getSessionUser = async ({ userId }: GetSessionUserParams) => {
  const [row] = await getDb()
    .select({
      userId: users.userId,
      userEmail: users.userEmail,
      userName: users.userName,
      userRole: users.userRole,
      facilityCode: users.facilityCode,
      facilityName: facilities.facilityName,
    })
    .from(users)
    .leftJoin(facilities, eq(users.facilityCode, facilities.facilityCode))
    .where(and(eq(users.userId, userId), isNull(users.deletedAt)));

  return row;
};

export interface GetUserCredentialParams {
  email: string;
}

export const getUserCredential = async ({ email }: GetUserCredentialParams) => {
  const [row] = await getDb()
    .select({ userId: users.userId, password: users.password })
    .from(users)
    .where(and(eq(users.userEmail, email), isNull(users.deletedAt)));

  return row;
};
