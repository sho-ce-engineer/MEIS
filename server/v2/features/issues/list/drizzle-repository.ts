import { and, asc, count, desc, eq, ilike, sql } from 'drizzle-orm';
import { getDb } from '~/server/db';
import { issues, users } from '~/server/db/schema';

const sortColumnMap = {
  respondedAt: issues.respondedAt,
  reporterName: users.userName,
  equipmentId: issues.equipmentId,
  equipmentSerialNumber: issues.equipmentSerialNumber,
  location: issues.location,
} as const;

interface IssueConditions {
  facilityCode: string;
  /** 日本時間の日付（例：2026-10-16） */
  respondedDate?: string;
  equipmentId?: string;
  equipmentSerialNumber?: string;
  location?: string;
}

export interface SelectIssueRowsParams extends IssueConditions {
  page: number;
  itemsPerPage: number;
  sortBy: keyof typeof sortColumnMap;
  sortOrder: 'asc' | 'desc';
}

const buildWhereCondition = ({
  facilityCode,
  respondedDate,
  equipmentId,
  equipmentSerialNumber,
  location,
}: IssueConditions) =>
  and(
    eq(issues.facilityCode, facilityCode),
    respondedDate
      ? sql`(${issues.respondedAt} AT TIME ZONE 'Asia/Tokyo')::date = ${respondedDate}`
      : undefined,
    equipmentId ? ilike(issues.equipmentId, `%${equipmentId}%`) : undefined,
    equipmentSerialNumber
      ? ilike(issues.equipmentSerialNumber, `%${equipmentSerialNumber}%`)
      : undefined,
    location ? ilike(issues.location, `%${location}%`) : undefined,
  );

export const selectIssueRows = async ({
  page,
  itemsPerPage,
  sortBy,
  sortOrder,
  ...conditions
}: SelectIssueRowsParams) => {
  const orderFn = sortOrder === 'asc' ? asc : desc;

  return (
    getDb()
      .select({
        issueId: issues.issueId,
        respondedAt: issues.respondedAt,
        reporterName: users.userName,
        equipmentId: issues.equipmentId,
        equipmentSerialNumber: issues.equipmentSerialNumber,
        location: issues.location,
        description: issues.description,
      })
      .from(issues)
      .innerJoin(
        users,
        and(
          eq(users.userId, issues.reporterUserId),
          eq(users.facilityCode, issues.facilityCode),
        ),
      )
      .where(buildWhereCondition(conditions))
      // 同じ値の中の順番も決めて、ページをまたいだ重複と抜けを防ぐ
      .orderBy(orderFn(sortColumnMap[sortBy]), asc(issues.issueId))
      .limit(itemsPerPage)
      .offset((page - 1) * itemsPerPage)
  );
};

export const countIssueRows = async (conditions: IssueConditions) => {
  const [countRow] = await getDb()
    .select({ total: count() })
    .from(issues)
    .where(buildWhereCondition(conditions));

  return countRow?.total ?? 0;
};
