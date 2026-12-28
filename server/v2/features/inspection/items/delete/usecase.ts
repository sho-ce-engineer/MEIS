import { AppError } from '~/server/v2/lib/app-error';
import {
  type DeleteInspectionItemRowParams,
  deleteInspectionItemRow,
} from './drizzle-repository';

export type DeleteInspectionItemParams = DeleteInspectionItemRowParams;

/** 行を消したときはnull、点検結果があって論理削除したときはその項目を返す */
export const deleteInspectionItem = async (
  params: DeleteInspectionItemParams,
) => {
  const outcome = await deleteInspectionItemRow(params);
  if (outcome === 'not_found') throw new AppError({ code: 'NOT_FOUND' });
  return outcome;
};
