import { and, count, eq, sql } from 'drizzle-orm';
import { getDb } from '~/server/db';
import { issues } from '~/server/db/schema';

export const countTodayIssueRows = async (facilityCode: string) => {
  const [countRow] = await getDb()
    .select({ count: count() })
    .from(issues)
    .where(
      and(
        eq(issues.facilityCode, facilityCode),
        sql`(${issues.reportedDate} AT TIME ZONE 'Asia/Tokyo')::date
          = (CURRENT_TIMESTAMP AT TIME ZONE 'Asia/Tokyo')::date`,
      ),
    );

  return countRow?.count ?? 0;
};
