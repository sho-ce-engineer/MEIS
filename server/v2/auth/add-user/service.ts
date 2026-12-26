import bcrypt from 'bcryptjs';
import { eq, sql } from 'drizzle-orm';
import { getDb } from '~/server/db';
import { facilities, invitations, users } from '~/server/db/schema';

export interface GetUserByEmailParams {
  email: string;
}

export const getUserByEmail = async ({ email }: GetUserByEmailParams) => {
  const [row] = await getDb()
    .select({ userId: users.userId })
    .from(users)
    .where(eq(users.userEmail, email));

  return row;
};

export interface GetInvitationParams {
  inviteCode: string;
}

export const getInvitation = async ({ inviteCode }: GetInvitationParams) => {
  const [row] = await getDb()
    .select({
      email: invitations.email,
      facilityCode: invitations.facilityCode,
      userRole: invitations.userRole,
      expiresAt: invitations.expiresAt,
      facilityName: facilities.facilityName,
    })
    .from(invitations)
    .leftJoin(facilities, eq(invitations.facilityCode, facilities.facilityCode))
    .where(eq(invitations.inviteCode, inviteCode));

  return row;
};

type Db = ReturnType<typeof getDb>;
type Transaction = Parameters<Parameters<Db['transaction']>[0]>[0];

interface InsertUserParams {
  userEmail: string;
  hashedPassword: string;
  userName: string;
  facilityCode: string;
  userRole: string;
}

const insertUser = async (
  tx: Transaction,
  {
    userEmail,
    hashedPassword,
    userName,
    facilityCode,
    userRole,
  }: InsertUserParams,
) => {
  const [row] = await tx
    .insert(users)
    .values({
      userId: crypto.randomUUID(),
      userEmail,
      password: hashedPassword,
      userName,
      facilityCode,
      userRole,
    })
    .returning({
      userId: users.userId,
      userEmail: users.userEmail,
      userName: users.userName,
      facilityCode: users.facilityCode,
      userRole: users.userRole,
    });
  if (!row) {
    throw new Error('Inserted user was not returned');
  }

  return row;
};

export interface AddUserWithFacilityParams {
  userEmail: string;
  password: string;
  userName: string;
  facilityName: string;
}

export const addUserWithFacility = async ({
  userEmail,
  password,
  userName,
  facilityName,
}: AddUserWithFacilityParams) => {
  const hashedPassword = await bcrypt.hash(password, 10);

  return await getDb().transaction(async (tx) => {
    const facilityCode = crypto.randomUUID();
    await tx.insert(facilities).values({ facilityCode, facilityName });

    return await insertUser(tx, {
      userEmail,
      hashedPassword,
      userName,
      facilityCode,
      userRole: 'admin',
    });
  });
};

export interface AddInvitedUserParams {
  userEmail: string;
  password: string;
  userName: string;
  facilityCode: string;
  userRole: string;
  inviteCode: string;
}

export const addInvitedUser = async ({
  userEmail,
  password,
  userName,
  facilityCode,
  userRole,
  inviteCode,
}: AddInvitedUserParams) => {
  const hashedPassword = await bcrypt.hash(password, 10);

  return await getDb().transaction(async (tx) => {
    const newUser = await insertUser(tx, {
      userEmail,
      hashedPassword,
      userName,
      facilityCode,
      userRole,
    });

    await tx
      .update(invitations)
      .set({ inviteCode: sql`CONCAT('USED_', ${invitations.inviteCode})` })
      .where(eq(invitations.inviteCode, inviteCode));

    return newUser;
  });
};
