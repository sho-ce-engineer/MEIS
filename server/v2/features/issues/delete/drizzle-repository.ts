import { and, eq } from 'drizzle-orm';
import { getDb } from '~/server/db';
import { issues } from '~/server/db/schema';

export interface DeleteIssueRowParams {
  facilityCode: string;
  issueId: string;
}

export const deleteIssueRow = async ({
  facilityCode,
  issueId,
}: DeleteIssueRowParams) => {
  await getDb()
    .delete(issues)
    .where(
      and(eq(issues.facilityCode, facilityCode), eq(issues.issueId, issueId)),
    );
};
