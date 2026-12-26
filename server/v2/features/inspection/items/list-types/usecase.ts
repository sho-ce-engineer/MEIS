import {
  type SelectInspectionTypeRowsParams,
  selectInspectionTypeRows,
} from './drizzle-repository';

export type ListInspectionTypesParams = SelectInspectionTypeRowsParams;

export async function listInspectionTypes(params: ListInspectionTypesParams) {
  return await selectInspectionTypeRows(params);
}
