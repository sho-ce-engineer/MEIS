import { eq } from 'drizzle-orm';
import { getDb } from '~/server/db';
import { equipmentLedger } from '~/server/db/schema';

export interface SelectEquipmentManufacturerRowsParams {
  facilityCode: string;
}

export async function selectEquipmentManufacturerRows({
  facilityCode,
}: SelectEquipmentManufacturerRowsParams) {
  const rows = await getDb()
    .selectDistinct({
      equipmentManufacturer: equipmentLedger.equipmentManufacturer,
    })
    .from(equipmentLedger)
    .where(eq(equipmentLedger.facilityCode, facilityCode));

  return rows;
}
