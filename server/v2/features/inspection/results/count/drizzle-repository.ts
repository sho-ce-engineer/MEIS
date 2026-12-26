import { and, eq, sql } from 'drizzle-orm';
import { getDb } from '~/server/db';
import { inspectionResults } from '~/server/db/schema';

export interface CountInspectionResultRowsParams {
  facilityCode: string;
  jpyDate: string;
}

export const countInspectionResultRows = async ({
  facilityCode,
  jpyDate,
}: CountInspectionResultRowsParams) => {
  const [countRow] = await getDb()
    .select({
      count: sql<string>`COUNT(DISTINCT ${inspectionResults.inspectionDate})`,
    })
    .from(inspectionResults)
    .where(
      and(
        eq(inspectionResults.facilityCode, facilityCode),
        sql`(${inspectionResults.inspectionDate} AT TIME ZONE 'Asia/Tokyo')::date = ${jpyDate}::date`,
      ),
    );

  return Number(countRow?.count ?? 0);
};
