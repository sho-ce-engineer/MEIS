import {
  type SelectEquipmentTypeRowsParams,
  selectEquipmentTypeRows,
} from './drizzle-repository';

export type ListEquipmentTypesParams = SelectEquipmentTypeRowsParams;

export const listEquipmentTypes = (params: ListEquipmentTypesParams) =>
  selectEquipmentTypeRows(params);
