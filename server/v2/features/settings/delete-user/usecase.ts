import { type DeleteUserRowParams, deleteUserRow } from './drizzle-repository';

export type DeleteUserParams = DeleteUserRowParams;

export const deleteUser = async (params: DeleteUserParams) =>
  await deleteUserRow(params);
