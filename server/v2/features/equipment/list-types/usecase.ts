import {
  type SelectCandidateValuesParams,
  selectCandidateValues,
} from '../drizzle-shared-repository';

export type ListEquipmentTypesParams = Omit<
  SelectCandidateValuesParams,
  'column' | 'equipmentType'
>;

export const listEquipmentTypes = async (params: ListEquipmentTypesParams) => ({
  items: await selectCandidateValues({ ...params, column: 'equipmentType' }),
});
