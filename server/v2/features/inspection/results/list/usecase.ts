import { formatInTimeZone } from 'date-fns-tz';
import {
  countInspectionResultRows,
  type SelectInspectionResultRowsParams,
  selectInspectionResultRows,
} from './drizzle-repository';

export type ListInspectionResultsParams = SelectInspectionResultRowsParams;

export const listInspectionResults = async (
  params: ListInspectionResultsParams,
) => {
  const rows = await selectInspectionResultRows(params);
  const items = rows.map((row) => ({
    ...row,
    inspectionDate: row.inspectionDate
      ? formatInTimeZone(row.inspectionDate, 'Asia/Tokyo', 'yyyy-MM-dd')
      : row.inspectionDate,
  }));

  const total = await countInspectionResultRows(params);

  return { items, total };
};
