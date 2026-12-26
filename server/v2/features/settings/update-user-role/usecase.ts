import {
  type UpdateUserRoleRowParams,
  updateUserRoleRow,
} from './drizzle-repository';

export type UpdateUserRoleParams = UpdateUserRoleRowParams;

export const updateUserRole = async (params: UpdateUserRoleParams) =>
  await updateUserRoleRow(params);
