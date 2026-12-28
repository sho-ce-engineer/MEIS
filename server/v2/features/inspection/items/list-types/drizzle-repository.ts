import { and, asc, eq, isNull } from 'drizzle-orm';
import { getDb } from '~/server/db';
import { inspectionItems } from '~/server/db/schema';

export interface SelectInspectionTypesParams {
  facilityCode: string;
  equipmentModel: string;
}

export const selectInspectionTypes = async ({
  facilityCode,
  equipmentModel,
}: SelectInspectionTypesParams) => {
  const rows = await getDb()
    .selectDistinct({ inspectionType: inspectionItems.inspectionType })
    .from(inspectionItems)
    .where(
      and(
        eq(inspectionItems.facilityCode, facilityCode),
        eq(inspectionItems.equipmentModel, equipmentModel),
        isNull(inspectionItems.deletedAt),
      ),
    )
    .orderBy(asc(inspectionItems.inspectionType));

  return rows.map(({ inspectionType }) => inspectionType);
};
