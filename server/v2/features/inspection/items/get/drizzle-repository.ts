import { and, eq } from 'drizzle-orm';
import { getDb } from '~/server/db';
import { inspectionItems } from '~/server/db/schema';
import { inspectionItemColumns } from '../drizzle-shared-repository';

export interface SelectInspectionItemRowParams {
  facilityCode: string;
  inspectionItemId: string;
}

/** 論理削除した項目も返す */
export const selectInspectionItemRow = async ({
  facilityCode,
  inspectionItemId,
}: SelectInspectionItemRowParams) => {
  const [row] = await getDb()
    .select(inspectionItemColumns)
    .from(inspectionItems)
    .where(
      and(
        eq(inspectionItems.facilityCode, facilityCode),
        eq(inspectionItems.inspectionItemId, inspectionItemId),
      ),
    );
  return row;
};
