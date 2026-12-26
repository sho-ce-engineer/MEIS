import {
  type SelectInspectionItemDetailRowsParams,
  selectInspectionItemDetailRows,
} from '~/server/v2/features/inspection/items/list-details/drizzle-repository';

export type ListInspectionItemDetailsParams =
  SelectInspectionItemDetailRowsParams;

export async function listInspectionItemDetails(
  params: ListInspectionItemDetailsParams,
) {
  return await selectInspectionItemDetailRows(params);
}
