import {
  type SelectInspectionTypeRowsParams,
  selectInspectionTypeRows,
} from '~/server/v2/features/inspection/items/list-types/drizzle-repository';

export type ListInspectionTypesParams = SelectInspectionTypeRowsParams;

export async function listInspectionTypes(params: ListInspectionTypesParams) {
  return await selectInspectionTypeRows(params);
}
