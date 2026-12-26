import { getDb } from '~/server/db';
import { issues } from '~/server/db/schema';

export interface InsertIssueRowParams {
  issueId: string;
  facilityCode: string;
  reportedDate: string;
  reporter: string;
  location: string;
  description: string;
  equipmentId: string;
}

export const insertIssueRow = async (params: InsertIssueRowParams) => {
  await getDb().insert(issues).values(params);
};
