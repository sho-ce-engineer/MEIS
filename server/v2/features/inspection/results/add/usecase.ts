import {
  type InsertInspectionResultRowsParams,
  insertInspectionResultRows,
} from './drizzle-repository';

export type AddInspectionResultsParams = InsertInspectionResultRowsParams;

export const addInspectionResults = async (
  params: AddInspectionResultsParams,
) => {
  await insertInspectionResultRows(params);
};
