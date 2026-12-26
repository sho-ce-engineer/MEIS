import { and, asc, count, desc, eq, isNull } from 'drizzle-orm';
import { getDb } from '~/server/db';
import { users } from '~/server/db/schema';

const sortColumnMap = {
  userName: users.userName,
  userRole: users.userRole,
} as const;

export type SortBy = keyof typeof sortColumnMap;
export type SortOrder = 'asc' | 'desc';

export interface SelectUserRowsParams {
  facilityCode: string;
  page: number;
  itemsPerPage: number;
  sortBy: SortBy;
  sortOrder: SortOrder;
}

export const selectUserRows = async ({
  facilityCode,
  page,
  itemsPerPage,
  sortBy,
  sortOrder,
}: SelectUserRowsParams) => {
  const orderFn = sortOrder === 'asc' ? asc : desc;

  return await getDb()
    .select({
      userId: users.userId,
      userName: users.userName,
      userRole: users.userRole,
    })
    .from(users)
    .where(and(eq(users.facilityCode, facilityCode), isNull(users.deletedAt)))
    // 同じ値の中の順番も決めて、ページをまたいだ重複と抜けを防ぐ
    .orderBy(orderFn(sortColumnMap[sortBy]), asc(users.userId))
    .limit(itemsPerPage)
    .offset((page - 1) * itemsPerPage);
};

export interface CountUserRowsParams {
  facilityCode: string;
}

export const countUserRows = async ({ facilityCode }: CountUserRowsParams) => {
  const [row] = await getDb()
    .select({ total: count() })
    .from(users)
    .where(and(eq(users.facilityCode, facilityCode), isNull(users.deletedAt)));

  return row?.total ?? 0;
};
