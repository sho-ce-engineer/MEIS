import {
  type CountInspectionResultRowsParams,
  countInspectionResultRows,
} from './drizzle-repository';

export type CountInspectionResultsParams = CountInspectionResultRowsParams;

export const countInspectionResults = async (
  params: CountInspectionResultsParams,
) => await countInspectionResultRows(params);
