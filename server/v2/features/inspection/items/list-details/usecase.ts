import {
  type SelectInspectionItemDetailRowsParams,
  selectInspectionItemDetailRows,
} from './drizzle-repository';

export type ListInspectionItemDetailsParams =
  SelectInspectionItemDetailRowsParams;

export async function listInspectionItemDetails(
  params: ListInspectionItemDetailsParams,
) {
  return await selectInspectionItemDetailRows(params);
}
