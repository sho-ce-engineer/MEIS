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
      equipmentId: equipmentLedger.equipmentId,
      equipmentName: equipmentLedger.equipmentName,
      equipmentModel: equipmentLedger.equipmentModel,
      equipmentManufacturer: equipmentLedger.equipmentManufacturer,
      equipmentSerialNumber: equipmentLedger.equipmentSerialNumber,
      equipmentType: equipmentLedger.equipmentType,
      acquisitionDate: equipmentLedger.acquisitionDate,
      equipmentIsActive: equipmentLedger.equipmentIsActive,
      equipmentNotes: equipmentLedger.equipmentNotes,
      equipmentMaintenanceContract:
        equipmentLedger.equipmentMaintenanceContract,
      equipmentStorageLocation: equipmentLedger.equipmentStorageLocation,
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
