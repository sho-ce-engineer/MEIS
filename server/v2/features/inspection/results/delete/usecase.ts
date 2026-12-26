import {
  type DeleteInspectionResultRowsOutcome,
  deleteInspectionResultRows,
} from './drizzle-repository';

export interface DeleteInspectionResultsParams {
  facilityCode: string;
  userId: string;
  isAdmin: boolean;
  resultIds: string[];
}

export type DeleteInspectionResultsOutcome = DeleteInspectionResultRowsOutcome;

/** 1件でも削除できないものがあれば、1件も削除しない */
export const deleteInspectionResults = async ({
  facilityCode,
  userId,
  isAdmin,
  resultIds,
}: DeleteInspectionResultsParams): Promise<DeleteInspectionResultsOutcome> =>
  await deleteInspectionResultRows({
    facilityCode,
    resultIds,
    judge: (targets) => {
      if (!isAdmin && targets.some((target) => target.userId !== userId)) {
        return 'forbidden';
      }
      if (targets.some((target) => !target.isSavedToday)) {
        return 'expired';
      }
      return 'deleted';
    },
  });
