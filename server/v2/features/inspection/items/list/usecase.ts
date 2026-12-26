import {
  type SelectInspectionItemRowsParams,
  selectInspectionItemRows,
} from '~/server/v2/features/inspection/items/list/drizzle-repository';

export type ListInspectionItemsParams = SelectInspectionItemRowsParams;

export async function listInspectionItems(params: ListInspectionItemsParams) {
  return await selectInspectionItemRows(params);
}
