import {
  type SelectEquipmentModelRowsParams,
  selectEquipmentModelRows,
} from './drizzle-repository';

export type ListEquipmentModelsParams = SelectEquipmentModelRowsParams;

export const listEquipmentModels = (params: ListEquipmentModelsParams) =>
  selectEquipmentModelRows(params);
