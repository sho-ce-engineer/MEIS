import {
  type InspectionItemGroup,
  selectInspectionItemRows,
} from '../drizzle-shared-repository';

export type ListInspectionItemsParams = InspectionItemGroup;

export const listInspectionItems = async (
  params: ListInspectionItemsParams,
) => ({
  items: await selectInspectionItemRows(params),
});
