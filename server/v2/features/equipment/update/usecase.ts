import {
  type UpdateEquipmentRowParams,
  updateEquipmentRow,
} from './drizzle-repository';

export type UpdateEquipmentParams = UpdateEquipmentRowParams;

export const updateEquipment = (params: UpdateEquipmentParams) =>
  updateEquipmentRow(params);
