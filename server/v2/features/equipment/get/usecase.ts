import {
  type SelectEquipmentRowParams,
  selectEquipmentRow,
} from './drizzle-repository';

export type GetEquipmentParams = SelectEquipmentRowParams;

export const getEquipment = (params: GetEquipmentParams) =>
  selectEquipmentRow(params);
