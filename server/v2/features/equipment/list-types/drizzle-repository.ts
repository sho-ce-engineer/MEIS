import { eq } from 'drizzle-orm';
import { getDb } from '~/server/db';
import { equipmentLedger } from '~/server/db/schema';

export interface SelectEquipmentTypeRowsParams {
  facilityCode: string;
}

export async function selectEquipmentTypeRows({
  facilityCode,
}: SelectEquipmentTypeRowsParams) {
  const rows = await getDb()
    .selectDistinct({ equipmentType: equipmentLedger.equipmentType })
    .from(equipmentLedger)
    .where(eq(equipmentLedger.facilityCode, facilityCode));

  return rows;
}
