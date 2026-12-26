import {
  type DeleteIssueRowParams,
  deleteIssueRow,
} from '~/server/v2/features/issues/delete/drizzle-repository';

export type DeleteIssueParams = DeleteIssueRowParams;

export const deleteIssue = async (params: DeleteIssueParams) => {
  await deleteIssueRow(params);
};
