import { and, eq } from 'drizzle-orm';
import { getDb } from '~/server/db';
import { equipmentLedger } from '~/server/db/schema';

export interface SelectEquipmentRowParams {
  facilityCode: string;
  equipmentId: string;
}

export const selectEquipmentRow = async ({
  facilityCode,
  equipmentId,
}: SelectEquipmentRowParams) => {
  const [row] = await getDb()
    .select({
      equipmentName: equipmentLedger.equipmentName,
      equipmentModel: equipmentLedger.equipmentModel,
      equipmentSerialNumber: equipmentLedger.equipmentSerialNumber,
      equipmentType: equipmentLedger.equipmentType,
    })
    .from(equipmentLedger)
    .where(
      and(
        eq(equipmentLedger.equipmentId, equipmentId),
        eq(equipmentLedger.facilityCode, facilityCode),
      ),
    );
  return row;
};
