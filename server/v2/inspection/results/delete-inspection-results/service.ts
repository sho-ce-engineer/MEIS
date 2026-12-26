import { and, eq, inArray, sql } from 'drizzle-orm';
import { db } from '~/server/db';
import { inspectionResults } from '~/server/db/schema';

export interface DeleteInspectionResultsParams {
  facilityCode: string;
  userId: string;
  isAdmin: boolean;
  resultIds: string[];
}

export type DeleteInspectionResultsOutcome =
  | 'deleted'
  | 'forbidden'
  | 'expired';

/** 1件でも削除できないものがあれば、1件も削除しない */
export async function deleteInspectionResults({
  facilityCode,
  userId,
  isAdmin,
  resultIds,
}: DeleteInspectionResultsParams): Promise<DeleteInspectionResultsOutcome> {
  const targetCondition = and(
    eq(inspectionResults.facilityCode, facilityCode),
    inArray(inspectionResults.resultId, resultIds),
  );

  return await db.transaction(async (tx) => {
    const targets = await tx
      .select({
        userId: inspectionResults.userId,
        // 保存した日時が無い行は、当日とみなさない
        isSavedToday: sql<boolean>`COALESCE(
          (${inspectionResults.createdAt} AT TIME ZONE 'Asia/Tokyo')::date
            = (CURRENT_TIMESTAMP AT TIME ZONE 'Asia/Tokyo')::date,
          false
        )`,
      })
      .from(inspectionResults)
      .where(targetCondition);

    if (!isAdmin && targets.some((target) => target.userId !== userId)) {
      return 'forbidden';
    }
    if (targets.some((target) => !target.isSavedToday)) {
      return 'expired';
    }

    await tx.delete(inspectionResults).where(targetCondition);
    return 'deleted';
  });
}
