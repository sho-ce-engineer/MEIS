import {
  type SelectCandidateValuesParams,
  selectCandidateValues,
} from '../drizzle-shared-repository';

export type ListEquipmentManufacturersParams = Omit<
  SelectCandidateValuesParams,
  'column' | 'equipmentType'
>;

export const listEquipmentManufacturers = async (
  params: ListEquipmentManufacturersParams,
) => ({
  items: await selectCandidateValues({
    ...params,
    column: 'equipmentManufacturer',
  }),
});
