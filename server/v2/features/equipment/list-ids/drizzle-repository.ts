import { eq } from 'drizzle-orm';
import { getDb } from '~/server/db';
import { equipmentLedger } from '~/server/db/schema';

export interface SelectEquipmentIdRowsParams {
  facilityCode: string;
}

export async function selectEquipmentIdRows({
  facilityCode,
}: SelectEquipmentIdRowsParams) {
  const rows = await getDb()
    .selectDistinct({
      equipmentId: equipmentLedger.equipmentId,
    })
    .from(equipmentLedger)
    .where(eq(equipmentLedger.facilityCode, facilityCode));

  return rows;
}
