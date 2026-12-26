import {
  type UpdateInspectionItemRowParams,
  updateInspectionItemRow,
} from '~/server/v2/features/inspection/items/update/drizzle-repository';

export type UpdateInspectionItemParams = UpdateInspectionItemRowParams;

export async function updateInspectionItem(params: UpdateInspectionItemParams) {
  return await updateInspectionItemRow(params);
}
