import {
  type CopyInspectionItemRowsParams,
  copyInspectionItemRows,
} from './drizzle-repository';

export type CopyInspectionItemsParams = CopyInspectionItemRowsParams;

export async function copyInspectionItems(params: CopyInspectionItemsParams) {
  return await copyInspectionItemRows(params);
}
