import { countTodayIssueRows } from '~/server/v2/features/issues/count-today/drizzle-repository';

export const countTodayIssues = (facilityCode: string) =>
  countTodayIssueRows(facilityCode);
