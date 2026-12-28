import { AppError } from '~/server/v2/lib/app-error';
import type { FieldError } from '~/types/api-error';
import { getIssue } from '../get/usecase';
import {
  insertIssueRow,
  selectEquipmentRowById,
  selectEquipmentRowsBySerialNumber,
} from './drizzle-repository';

export interface AddIssueParams {
  facilityCode: string;
  userId: string;
  isAdmin: boolean;
  equipmentId: string | null;
  equipmentSerialNumber: string | null;
  respondedAt: string;
  location: string;
  description: string;
}

const invalidInput = (fields: FieldError[]) =>
  new AppError({ code: 'INVALID_INPUT', details: { fields } });

const findEquipmentById = async (
  facilityCode: string,
  equipmentId: string,
  enteredSerialNumber: string | null,
) => {
  const equipment = await selectEquipmentRowById({ facilityCode, equipmentId });
  if (!equipment) {
    throw invalidInput([{ field: 'equipmentId', reason: 'not_found' }]);
  }

  const errors: FieldError[] = [];
  if (!equipment.isActive) {
    errors.push({ field: 'equipmentId', reason: 'equipment_inactive' });
  }
  if (
    enteredSerialNumber &&
    enteredSerialNumber !== equipment.equipmentSerialNumber?.trim()
  ) {
    errors.push({
      field: 'equipmentSerialNumber',
      reason: 'serial_number_mismatch',
    });
  }
  if (errors.length > 0) throw invalidInput(errors);

  return equipment;
};

/** 台帳に無い製造番号は、院内管理IDを空のまま記録する */
const findEquipmentBySerialNumber = async (
  facilityCode: string,
  equipmentSerialNumber: string,
) => {
  const matches = await selectEquipmentRowsBySerialNumber({
    facilityCode,
    equipmentSerialNumber,
  });
  if (matches.length > 1) {
    throw invalidInput([
      { field: 'equipmentSerialNumber', reason: 'multiple_matches' },
    ]);
  }

  const equipment = matches.at(0);
  if (equipment && !equipment.isActive) {
    throw invalidInput([
      { field: 'equipmentSerialNumber', reason: 'equipment_inactive' },
    ]);
  }

  return equipment ?? { equipmentId: null, equipmentSerialNumber };
};

export const addIssue = async ({
  facilityCode,
  userId,
  isAdmin,
  equipmentId,
  equipmentSerialNumber,
  respondedAt,
  location,
  description,
}: AddIssueParams) => {
  if (new Date(respondedAt) > new Date()) {
    throw invalidInput([{ field: 'respondedAt', reason: 'in_future' }]);
  }

  const equipment = equipmentId
    ? await findEquipmentById(facilityCode, equipmentId, equipmentSerialNumber)
    : await findEquipmentBySerialNumber(
        facilityCode,
        equipmentSerialNumber ?? '',
      );

  const issueId = crypto.randomUUID();
  await insertIssueRow({
    issueId,
    facilityCode,
    reporterUserId: userId,
    equipmentId: equipment.equipmentId,
    equipmentSerialNumber: equipment.equipmentSerialNumber,
    respondedAt,
    location,
    description,
  });

  return await getIssue({ facilityCode, issueId, userId, isAdmin });
};
