import {
  type DeleteInspectionItemRowParams,
  deleteInspectionItemRow,
} from '~/server/v2/features/inspection/items/delete/drizzle-repository';

export type DeleteInspectionItemParams = DeleteInspectionItemRowParams;

export async function deleteInspectionItem(params: DeleteInspectionItemParams) {
  return await deleteInspectionItemRow(params);
}
