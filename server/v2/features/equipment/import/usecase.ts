import {
  type InsertNewEquipmentRowsParams,
  insertNewEquipmentRows,
} from './drizzle-repository';

export type ImportEquipmentParams = InsertNewEquipmentRowsParams;

export const importEquipment = (params: ImportEquipmentParams) =>
  insertNewEquipmentRows(params);
