import { formatDateTime } from '../lib/format-date-time';
import {
  countIssueRows,
  type SelectIssueRowsParams,
  selectIssueRows,
} from './drizzle-repository';

export type ListIssuesParams = SelectIssueRowsParams;

export const listIssues = async (params: ListIssuesParams) => {
  const rows = await selectIssueRows(params);
  const total = await countIssueRows(params);

  const items = rows.map((row) => ({
    ...row,
    respondedAt: formatDateTime(row.respondedAt),
  }));

  return { items, total };
};
