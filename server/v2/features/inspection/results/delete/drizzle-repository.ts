import { and, eq, inArray, sql } from 'drizzle-orm';
import { getDb } from '~/server/db';
import { inspectionResults } from '~/server/db/schema';

export interface DeletionTarget {
  userId: string;
  isSavedToday: boolean;
}

export type DeleteInspectionResultRowsOutcome =
  | 'deleted'
  | 'forbidden'
  | 'expired';

export interface DeleteInspectionResultRowsParams {
  facilityCode: string;
  resultIds: string[];
  /** 対象の行を見て、削除してよいかを決める。'deleted'を返したときだけ削除する */
  judge: (targets: DeletionTarget[]) => DeleteInspectionResultRowsOutcome;
}

/** 対象の確認と削除を、1つのトランザクションで行う */
export const deleteInspectionResultRows = async ({
  facilityCode,
  resultIds,
  judge,
}: DeleteInspectionResultRowsParams) => {
  const targetCondition = and(
    eq(inspectionResults.facilityCode, facilityCode),
    inArray(inspectionResults.resultId, resultIds),
  );

  return await getDb().transaction(async (tx) => {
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

    const outcome = judge(targets);
    if (outcome === 'deleted') {
      await tx.delete(inspectionResults).where(targetCondition);
    }

    return outcome;
  });
};
