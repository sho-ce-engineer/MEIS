import { and, eq, inArray } from 'drizzle-orm';
import { getDb } from '~/server/db';
import { inspectionItems } from '~/server/db/schema';

export interface SelectInspectionItemDetailRowsParams {
  facilityCode: string;
  inspectionItemIds: string[];
}

export async function selectInspectionItemDetailRows({
  facilityCode,
  inspectionItemIds,
}: SelectInspectionItemDetailRowsParams) {
  const rows = await getDb()
    .select({
      inspectionItemId: inspectionItems.inspectionItemId,
      inspectionItem: inspectionItems.inspectionItem,
      inspectionItemDescription: inspectionItems.inspectionItemDescription,
      inspectionItemCategory: inspectionItems.inspectionItemCategory,
      inspectionSortNumber: inspectionItems.inspectionSortNumber,
      suffix: inspectionItems.suffix,
    })
    .from(inspectionItems)
    .where(
      and(
        inArray(inspectionItems.inspectionItemId, inspectionItemIds),
        eq(inspectionItems.facilityCode, facilityCode),
      ),
    );

  return rows;
}
