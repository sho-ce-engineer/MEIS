import { db } from '~/server/db';
import { issues } from '~/server/db/schema';

export interface AddIssueParams {
  facilityCode: string;
  reportedDate: string;
  reporter: string;
  location: string;
  description: string;
  equipmentId: string;
}

export async function addIssue({
  facilityCode,
  reportedDate,
  reporter,
  location,
  description,
  equipmentId,
}: AddIssueParams) {
  await db.insert(issues).values({
    issueId: crypto.randomUUID(),
    reportedDate,
    reporter,
    location,
    description,
    equipmentId,
    facilityCode,
  });
}
