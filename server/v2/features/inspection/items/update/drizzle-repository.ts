import { and, eq } from 'drizzle-orm';
import { getDb } from '~/server/db';
import { inspectionItems } from '~/server/db/schema';
import {
  type NumericValue,
  toNumericColumn,
} from '~/server/v2/features/inspection/items/lib/to-numeric-column';

export interface UpdateInspectionItemRowParams {
  facilityCode: string;
  inspectionItemId: string;
  inspectionType: string;
  inspectionItemCategory: string;
  inspectionItem: string;
  inspectionItemDescription?: string;
  inspectionComponentType: string;
  inspectionSortNumber: number;
  min?: NumericValue;
  max?: NumericValue;
  suffix?: string;
  lowerLimit?: NumericValue;
  upperLimit?: NumericValue;
}

export async function updateInspectionItemRow({
  facilityCode,
  inspectionItemId,
  inspectionType,
  inspectionItemCategory,
  inspectionItem,
  inspectionItemDescription,
  inspectionComponentType,
  inspectionSortNumber,
  min,
  max,
  suffix,
  lowerLimit,
  upperLimit,
}: UpdateInspectionItemRowParams) {
  const [row] = await getDb()
    .update(inspectionItems)
    .set({
      inspectionType,
      inspectionItemCategory,
      inspectionItem,
      inspectionItemDescription,
      inspectionComponentType,
      inspectionSortNumber,
      min: toNumericColumn(min),
      max: toNumericColumn(max),
      suffix,
      lowerlimit: toNumericColumn(lowerLimit),
      upperlimit: toNumericColumn(upperLimit),
    })
    .where(
      and(
        eq(inspectionItems.inspectionItemId, inspectionItemId),
        eq(inspectionItems.facilityCode, facilityCode),
      ),
    )
    .returning();

  return row;
}
