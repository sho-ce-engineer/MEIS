import {
  type UpdateInspectionItemRowParams,
  updateInspectionItemRow,
} from './drizzle-repository';

export type UpdateInspectionItemParams = UpdateInspectionItemRowParams;

export async function updateInspectionItem(params: UpdateInspectionItemParams) {
  return await updateInspectionItemRow(params);
}
