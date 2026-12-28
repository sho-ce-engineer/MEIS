import { getDb } from '~/server/db';
import { inspectionItems } from '~/server/db/schema';
import {
  inspectionItemColumns,
  lockInspectionItems,
  selectLastSortNumbers,
} from '../drizzle-shared-repository';
import type { AddInspectionItemRequest } from './request-schema';

export type InsertInspectionItemRowParams = AddInspectionItemRequest & {
  facilityCode: string;
  inspectionItemId: string;
};

/** 同じ型番・点検の種類・区分の末尾に追加する */
export const insertInspectionItemRow = async (
  params: InsertInspectionItemRowParams,
) =>
  await getDb().transaction(async (tx) => {
    await lockInspectionItems(tx, params.facilityCode);
    const lastSortNumbers = await selectLastSortNumbers(tx, params);

    const [row] = await tx
      .insert(inspectionItems)
      .values({
        ...params,
        inspectionSortNumber:
          (lastSortNumbers.get(params.inspectionItemCategory) ?? 0) + 1,
      })
      .returning(inspectionItemColumns);
    return row;
  });
