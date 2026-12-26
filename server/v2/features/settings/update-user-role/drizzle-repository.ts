import { and, asc, eq, isNull, sql } from 'drizzle-orm';
import { getDb } from '~/server/db';
import { users } from '~/server/db/schema';

export interface UpdateUserRoleRowParams {
  facilityCode: string;
  userId: string;
  userRole: string;
  /** 施設の今の管理者を見て、変えてはいけなければ例外を投げる */
  assertUpdatable: (adminUserIds: string[]) => void;
}

/** 管理者の確認と更新を、1つのトランザクションで行う */
export const updateUserRoleRow = async ({
  facilityCode,
  userId,
  userRole,
  assertUpdatable,
}: UpdateUserRoleRowParams) =>
  await getDb().transaction(async (tx) => {
    // 管理者どうしが同時に相手を一般にしても0人にならないよう、行をロックする。
    // 互いに待ち続けないよう、ロックの順番をそろえる
    const admins = await tx
      .select({ userId: users.userId })
      .from(users)
      .where(
        and(
          eq(users.facilityCode, facilityCode),
          eq(users.userRole, 'admin'),
          isNull(users.deletedAt),
        ),
      )
      .orderBy(asc(users.userId))
      .for('update');

    assertUpdatable(admins.map((admin) => admin.userId));

    const [row] = await tx
      .update(users)
      .set({ userRole, updatedAt: sql`CURRENT_TIMESTAMP` })
      .where(
        and(
          eq(users.userId, userId),
          eq(users.facilityCode, facilityCode),
          isNull(users.deletedAt),
        ),
      )
      .returning({
        userId: users.userId,
        userName: users.userName,
        userRole: users.userRole,
      });
    return row;
  });
