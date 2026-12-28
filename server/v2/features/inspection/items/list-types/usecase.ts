import {
  type SelectInspectionTypesParams,
  selectInspectionTypes,
} from './drizzle-repository';

export type ListInspectionTypesParams = SelectInspectionTypesParams;

export const listInspectionTypes = async (
  params: ListInspectionTypesParams,
) => ({
  items: await selectInspectionTypes(params),
});
