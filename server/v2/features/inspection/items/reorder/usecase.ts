import {
  type UpdateInspectionItemRowsParams,
  updateInspectionItemRows,
} from '~/server/v2/features/inspection/items/reorder/drizzle-repository';

export type ReorderInspectionItemsParams = UpdateInspectionItemRowsParams;

export async function reorderInspectionItems(
  params: ReorderInspectionItemsParams,
) {
  return await updateInspectionItemRows(params);
}
