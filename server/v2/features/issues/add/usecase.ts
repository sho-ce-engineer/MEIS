import {
  type InsertIssueRowParams,
  insertIssueRow,
} from '~/server/v2/features/issues/add/drizzle-repository';

export type AddIssueParams = Omit<InsertIssueRowParams, 'issueId'>;

export const addIssue = async (params: AddIssueParams) => {
  await insertIssueRow({ ...params, issueId: crypto.randomUUID() });
};
