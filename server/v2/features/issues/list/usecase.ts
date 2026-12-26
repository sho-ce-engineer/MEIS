import { formatInTimeZone } from 'date-fns-tz';
import {
  countIssueRows,
  type SelectIssueRowsParams,
  selectIssueRows,
} from '~/server/v2/features/issues/list/drizzle-repository';

export type ListIssuesParams = SelectIssueRowsParams;

export const listIssues = async (params: ListIssuesParams) => {
  const rows = await selectIssueRows(params);
  const items = rows.map((row) => ({
    ...row,
    reportedDate: row.reportedDate
      ? formatInTimeZone(row.reportedDate, 'Asia/Tokyo', 'yyyy-MM-dd')
      : row.reportedDate,
  }));

  const total = await countIssueRows(params);

  return { items, total };
};
