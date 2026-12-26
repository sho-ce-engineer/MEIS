import {
  type UpdateInspectionItemRowsParams,
  updateInspectionItemRows,
} from './drizzle-repository';

export type ReorderInspectionItemsParams = UpdateInspectionItemRowsParams;

export async function reorderInspectionItems(
  params: ReorderInspectionItemsParams,
) {
  return await updateInspectionItemRows(params);
}
