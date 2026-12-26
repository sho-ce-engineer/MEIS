import {
  countUserRows,
  type SelectUserRowsParams,
  selectUserRows,
} from './drizzle-repository';

export type { SortOrder, SortRow } from './drizzle-repository';
export type ListUsersParams = SelectUserRowsParams;

export const listUsers = async (params: ListUsersParams) => {
  const items = await selectUserRows(params);
  const total = await countUserRows({ facilityCode: params.facilityCode });

  return { items, total };
};
