import {
  type DeleteInspectionItemRowParams,
  deleteInspectionItemRow,
} from './drizzle-repository';

export type DeleteInspectionItemParams = DeleteInspectionItemRowParams;

export async function deleteInspectionItem(params: DeleteInspectionItemParams) {
  return await deleteInspectionItemRow(params);
}
