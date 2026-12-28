import { and, eq, sql } from 'drizzle-orm';
import { getDb } from '~/server/db';
import { equipmentLedger, issues, users } from '~/server/db/schema';

export interface SelectIssueRowParams {
  facilityCode: string;
  issueId: string;
}

export const selectIssueRow = async ({
  facilityCode,
  issueId,
}: SelectIssueRowParams) => {
  const rows = await getDb()
    .select({
      issueId: issues.issueId,
      respondedAt: issues.respondedAt,
      reporterUserId: issues.reporterUserId,
      reporterName: users.userName,
      equipmentId: issues.equipmentId,
      equipmentName: equipmentLedger.equipmentName,
      equipmentSerialNumber: issues.equipmentSerialNumber,
      location: issues.location,
      description: issues.description,
      createdAt: issues.createdAt,
      // 報告した日時が無い行は、当日とみなさない
      isReportedToday: sql<boolean>`COALESCE(
        (${issues.createdAt} AT TIME ZONE 'Asia/Tokyo')::date
          = (CURRENT_TIMESTAMP AT TIME ZONE 'Asia/Tokyo')::date,
        false
      )`,
    })
    .from(issues)
    .innerJoin(
      users,
      and(
        eq(users.userId, issues.reporterUserId),
        eq(users.facilityCode, issues.facilityCode),
      ),
    )
    // 台帳と結び付かない報告もある
    .leftJoin(
      equipmentLedger,
      and(
        eq(equipmentLedger.equipmentId, issues.equipmentId),
        eq(equipmentLedger.facilityCode, issues.facilityCode),
      ),
    )
    .where(
      and(eq(issues.issueId, issueId), eq(issues.facilityCode, facilityCode)),
    );

  return rows.at(0);
};
