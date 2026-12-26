import {
  type SelectInspectionItemRowsParams,
  selectInspectionItemRows,
} from './drizzle-repository';

export type ListInspectionItemsParams = SelectInspectionItemRowsParams;

export async function listInspectionItems(params: ListInspectionItemsParams) {
  return await selectInspectionItemRows(params);
}
