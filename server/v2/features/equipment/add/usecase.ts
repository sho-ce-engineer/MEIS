import {
  type InsertEquipmentRowParams,
  insertEquipmentRow,
} from './drizzle-repository';

export type AddEquipmentParams = InsertEquipmentRowParams;

export const addEquipment = (params: AddEquipmentParams) =>
  insertEquipmentRow(params);
