import { AppError } from '~/server/v2/lib/app-error';
import {
  type SelectIssueRowParams,
  selectIssueRow,
} from '../drizzle-shared-repository';
import { formatDateTime } from '../lib/format-date-time';
import { type DeletionActor, judgeDeletion } from '../lib/judge-deletion';

export type GetIssueParams = SelectIssueRowParams & DeletionActor;

export const getIssue = async ({
  facilityCode,
  issueId,
  userId,
  isAdmin,
}: GetIssueParams) => {
  const row = await selectIssueRow({ facilityCode, issueId });
  if (!row) throw new AppError({ code: 'NOT_FOUND' });

  const { reporterUserId, isReportedToday, ...issue } = row;

  return {
    ...issue,
    respondedAt: formatDateTime(issue.respondedAt),
    createdAt: issue.createdAt && formatDateTime(issue.createdAt),
    deletable:
      judgeDeletion(
        { reporterUserId, isReportedToday },
        { userId, isAdmin },
      ) === 'deletable',
  };
};
