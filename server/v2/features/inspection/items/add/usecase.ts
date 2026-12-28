import { resolveNumericFields } from '../lib/resolve-numeric-fields';
import { insertInspectionItemRow } from './drizzle-repository';
import type { AddInspectionItemRequest } from './request-schema';

export type AddInspectionItemParams = AddInspectionItemRequest & {
  facilityCode: string;
};

export const addInspectionItem = async (params: AddInspectionItemParams) =>
  await insertInspectionItemRow({
    ...params,
    ...resolveNumericFields({
      inspectionComponentType: params.inspectionComponentType,
      input: params,
    }),
    inspectionItemId: crypto.randomUUID(),
  });
