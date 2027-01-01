import { AppError } from '~/server/v2/lib/app-error';
import {
  type SelectIssueRowParams,
  selectIssueRow,
} from '../drizzle-shared-repository';
import { type DeletionActor, judgeDeletion } from '../lib/judge-deletion';
import { deleteIssueRow } from './drizzle-repository';

export type DeleteIssueParams = SelectIssueRowParams & DeletionActor;

export const deleteIssue = async ({
  facilityCode,
  issueId,
  userId,
  isAdmin,
}: DeleteIssueParams) => {
  // 判断に使う報告者と報告した日時は後から変わらないので、行をロックしない
  const row = await selectIssueRow({ facilityCode, issueId });
  if (!row) throw new AppError({ code: 'NOT_FOUND' });

  const outcome = judgeDeletion(row, { userId, isAdmin });
  if (outcome === 'forbidden') throw new AppError({ code: 'FORBIDDEN' });
  if (outcome === 'expired') {
    throw new AppError({ code: 'DELETE_PERIOD_EXPIRED' });
  }

  await deleteIssueRow({ facilityCode, issueId });
};
