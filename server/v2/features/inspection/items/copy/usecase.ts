import {
  type CopyInspectionItemRowsParams,
  copyInspectionItemRows,
} from '~/server/v2/features/inspection/items/copy/drizzle-repository';

export type CopyInspectionItemsParams = CopyInspectionItemRowsParams;

export async function copyInspectionItems(params: CopyInspectionItemsParams) {
  return await copyInspectionItemRows(params);
}
