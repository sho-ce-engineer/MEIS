import {
  type SelectCandidateValuesParams,
  selectCandidateValues,
} from '../drizzle-shared-repository';

export type ListEquipmentIdsParams = Omit<
  SelectCandidateValuesParams,
  'column' | 'equipmentType'
>;

export const listEquipmentIds = async (params: ListEquipmentIdsParams) => ({
  items: await selectCandidateValues({ ...params, column: 'equipmentId' }),
});
