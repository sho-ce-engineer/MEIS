import { AppError } from '~/server/v2/lib/app-error';
import { resolveNumericFields } from '../lib/resolve-numeric-fields';
import { replaceInspectionItemRow } from './drizzle-repository';
import type { UpdateInspectionItemRequest } from './request-schema';

export interface UpdateInspectionItemParams {
  facilityCode: string;
  inspectionItemId: string;
  fields: UpdateInspectionItemRequest;
}

/** 過去の点検の履歴が変わらないよう、元の行は書き換えず、新しいIDで作り直す */
export const updateInspectionItem = async ({
  facilityCode,
  inspectionItemId,
  fields,
}: UpdateInspectionItemParams) => {
  const row = await replaceInspectionItemRow({
    facilityCode,
    inspectionItemId,
    newInspectionItemId: crypto.randomUUID(),
    buildRow: (current) => {
      const next = { ...current, ...fields };
      return {
        ...next,
        ...resolveNumericFields({
          inspectionComponentType: next.inspectionComponentType,
          input: fields,
          current,
        }),
      };
    },
  });
  if (!row) throw new AppError({ code: 'NOT_FOUND' });
  return row;
};
