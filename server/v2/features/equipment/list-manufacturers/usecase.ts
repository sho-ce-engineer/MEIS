import {
  type SelectEquipmentManufacturerRowsParams,
  selectEquipmentManufacturerRows,
} from './drizzle-repository';

export type ListEquipmentManufacturersParams =
  SelectEquipmentManufacturerRowsParams;

export const listEquipmentManufacturers = (
  params: ListEquipmentManufacturersParams,
) => selectEquipmentManufacturerRows(params);
