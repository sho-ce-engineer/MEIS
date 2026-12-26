import { and, eq } from 'drizzle-orm';
import { getDb } from '~/server/db';
import { inspectionItems } from '~/server/db/schema';

export interface SelectInspectionTypeRowsParams {
  facilityCode: string;
  equipmentModel: string;
}

export async function selectInspectionTypeRows({
  facilityCode,
  equipmentModel,
}: SelectInspectionTypeRowsParams) {
  const rows = await getDb()
    .selectDistinct({ inspectionType: inspectionItems.inspectionType })
    .from(inspectionItems)
    .where(
      and(
        eq(inspectionItems.equipmentModel, equipmentModel),
        eq(inspectionItems.facilityCode, facilityCode),
      ),
    );

  return rows;
}
