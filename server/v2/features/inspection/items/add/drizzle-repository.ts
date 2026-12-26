import { and, eq, max } from 'drizzle-orm';
import { getDb } from '~/server/db';
import { inspectionItems } from '~/server/db/schema';
import {
  type NumericValue,
  toNumericColumn,
} from '~/server/v2/features/inspection/items/lib/to-numeric-column';

export interface SelectMaxSortNumberParams {
  facilityCode: string;
  inspectionItemCategory: string;
  equipmentModel: string;
}

export async function selectMaxSortNumber({
  facilityCode,
  inspectionItemCategory,
  equipmentModel,
}: SelectMaxSortNumberParams) {
  const [row] = await getDb()
    .select({ maxSortNumber: max(inspectionItems.inspectionSortNumber) })
    .from(inspectionItems)
    .where(
      and(
        eq(inspectionItems.inspectionItemCategory, inspectionItemCategory),
        eq(inspectionItems.equipmentModel, equipmentModel),
        eq(inspectionItems.facilityCode, facilityCode),
      ),
    );

  return row?.maxSortNumber ?? null;
}

export interface InsertInspectionItemRowParams {
  facilityCode: string;
  inspectionItemId: string;
  inspectionType: string;
  inspectionItemCategory: string;
  inspectionItem: string;
  inspectionItemDescription?: string;
  inspectionComponentType: string;
  equipmentType: string;
  equipmentModel: string;
  inspectionSortNumber: number;
  min?: NumericValue;
  max?: NumericValue;
  suffix?: string;
  lowerLimit?: NumericValue;
  upperLimit?: NumericValue;
}

export async function insertInspectionItemRow({
  facilityCode,
  inspectionItemId,
  inspectionType,
  inspectionItemCategory,
  inspectionItem,
  inspectionItemDescription,
  inspectionComponentType,
  equipmentType,
  equipmentModel,
  inspectionSortNumber,
  min,
  max: maxValue,
  suffix,
  lowerLimit,
  upperLimit,
}: InsertInspectionItemRowParams) {
  const [row] = await getDb()
    .insert(inspectionItems)
    .values({
      inspectionItemId,
      inspectionType,
      inspectionItemCategory,
      inspectionItem,
      inspectionItemDescription,
      inspectionComponentType,
      facilityCode,
      equipmentType,
      equipmentModel,
      inspectionSortNumber,
      min: toNumericColumn(min),
      max: toNumericColumn(maxValue),
      suffix,
      lowerlimit: toNumericColumn(lowerLimit),
      upperlimit: toNumericColumn(upperLimit),
    })
    .returning();

  return row;
}
