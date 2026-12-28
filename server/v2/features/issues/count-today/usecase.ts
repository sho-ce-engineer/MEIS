import { countTodayIssueRows } from './drizzle-repository';

export const countTodayIssues = (facilityCode: string) =>
  countTodayIssueRows(facilityCode);
