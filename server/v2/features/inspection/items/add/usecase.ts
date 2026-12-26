import {
  type InsertInspectionItemRowParams,
  insertInspectionItemRow,
  selectMaxSortNumber,
} from '~/server/v2/features/inspection/items/add/drizzle-repository';

export type AddInspectionItemParams = Omit<
  InsertInspectionItemRowParams,
  'inspectionItemId' | 'inspectionSortNumber'
>;

export async function addInspectionItem(params: AddInspectionItemParams) {
  const { facilityCode, inspectionItemCategory, equipmentModel } = params;
  const maxSortNumber = await selectMaxSortNumber({
    facilityCode,
    inspectionItemCategory,
    equipmentModel,
  });

  return await insertInspectionItemRow({
    ...params,
    inspectionItemId: crypto.randomUUID(),
    inspectionSortNumber: (maxSortNumber ?? 0) + 1,
  });
}
