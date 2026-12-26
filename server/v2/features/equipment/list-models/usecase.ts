import {
  type SelectCandidateValuesParams,
  selectCandidateValues,
} from '../drizzle-shared-repository';

export type ListEquipmentModelsParams = Omit<
  SelectCandidateValuesParams,
  'column' | 'equipmentType'
> & { equipmentType: string };

export const listEquipmentModels = async (
  params: ListEquipmentModelsParams,
) => ({
  items: await selectCandidateValues({ ...params, column: 'equipmentModel' }),
});
