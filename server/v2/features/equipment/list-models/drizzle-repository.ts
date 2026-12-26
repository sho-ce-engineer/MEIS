import { and, eq } from 'drizzle-orm';
import { getDb } from '~/server/db';
import { equipmentLedger } from '~/server/db/schema';

export interface SelectEquipmentModelRowsParams {
  facilityCode: string;
  equipmentType: string;
}

export async function selectEquipmentModelRows({
  facilityCode,
  equipmentType,
}: SelectEquipmentModelRowsParams) {
  const rows = await getDb()
    .selectDistinct({ equipmentModel: equipmentLedger.equipmentModel })
    .from(equipmentLedger)
    .where(
      and(
        eq(equipmentLedger.equipmentType, equipmentType),
        eq(equipmentLedger.facilityCode, facilityCode),
      ),
    );
  return rows;
}
