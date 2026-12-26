import {
  type SelectEquipmentIdRowsParams,
  selectEquipmentIdRows,
} from './drizzle-repository';

export type ListEquipmentIdsParams = SelectEquipmentIdRowsParams;

export const listEquipmentIds = (params: ListEquipmentIdsParams) =>
  selectEquipmentIdRows(params);
