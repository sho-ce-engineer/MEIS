import { AppError } from '~/server/v2/lib/app-error';
import {
  type SelectInspectionItemRowParams,
  selectInspectionItemRow,
} from './drizzle-repository';

export type GetInspectionItemParams = SelectInspectionItemRowParams;

export const getInspectionItem = async (params: GetInspectionItemParams) => {
  const row = await selectInspectionItemRow(params);
  if (!row) throw new AppError({ code: 'NOT_FOUND' });
  return row;
};
