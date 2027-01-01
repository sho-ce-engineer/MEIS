import { getDb } from '~/server/db';
import { equipmentLedger } from '~/server/db/schema';

export interface InsertEquipmentRowParams {
  equipmentId: string;
  equipmentName: string;
  equipmentModel?: string | null;
  equipmentManufacturer?: string | null;
  equipmentSerialNumber?: string | null;
  equipmentType?: string | null;
  facilityCode: string;
  acquisitionDate?: string | null;
  equipmentIsActive?: boolean;
  equipmentNotes?: string | null;
  equipmentMaintenanceContract?: string | null;
  equipmentStorageLocation?: string | null;
}

export const insertEquipmentRow = async ({
  equipmentId,
  equipmentName,
  equipmentModel,
  equipmentManufacturer,
  equipmentSerialNumber,
  equipmentType,
  facilityCode,
  acquisitionDate,
  equipmentIsActive,
  equipmentNotes,
  equipmentMaintenanceContract,
  equipmentStorageLocation,
}: InsertEquipmentRowParams) => {
  await getDb().insert(equipmentLedger).values({
    equipmentId,
    equipmentName,
    equipmentModel,
    equipmentManufacturer,
    equipmentSerialNumber,
    equipmentType,
    facilityCode,
    acquisitionDate,
    equipmentIsActive,
    equipmentNotes,
    equipmentMaintenanceContract,
    equipmentStorageLocation,
  });
};
