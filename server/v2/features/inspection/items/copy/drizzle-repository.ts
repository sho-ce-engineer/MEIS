import { and, eq, inArray, isNull, sql } from 'drizzle-orm';
import { getDb } from '~/server/db';
import { inspectionItems } from '~/server/db/schema';
import type { InspectionType } from '~/types/inspection';
import {
  inspectionItemColumns,
  lockInspectionItems,
  selectLastSortNumbers,
} from '../drizzle-shared-repository';

export interface CopyInspectionItemRowsParams {
  facilityCode: string;
  inspectionItemIds: string[];
  targetEquipmentType: string;
  targetEquipmentModel: string;
  targetInspectionType: InspectionType;
  /** 見つかった項目のIDを見て、写してはいけなければ例外を投げる */
  assertCopyable: (foundIds: string[]) => void;
}

/** 渡したIDの順に、写し先の区分ごとの末尾へ足す */
export const copyInspectionItemRows = async ({
  facilityCode,
  inspectionItemIds,
  targetEquipmentType,
  targetEquipmentModel,
  targetInspectionType,
  assertCopyable,
}: CopyInspectionItemRowsParams) =>
  await getDb().transaction(async (tx) => {
    await lockInspectionItems(tx, facilityCode);
    const sources = await tx
      .select(inspectionItemColumns)
      .from(inspectionItems)
      .where(
        and(
          eq(inspectionItems.facilityCode, facilityCode),
          inArray(inspectionItems.inspectionItemId, inspectionItemIds),
          isNull(inspectionItems.deletedAt),
        ),
      )
      .orderBy(
        sql`array_position(${sql.param(inspectionItemIds)}::text[], ${inspectionItems.inspectionItemId}::text)`,
      );
    assertCopyable(sources.map((source) => source.inspectionItemId));

    const target = {
      facilityCode,
      equipmentType: targetEquipmentType,
      equipmentModel: targetEquipmentModel,
      inspectionType: targetInspectionType,
    };
    const lastSortNumbers = await selectLastSortNumbers(tx, target);
    const values = sources.map((source) => {
      const category = source.inspectionItemCategory;
      const inspectionSortNumber = (lastSortNumbers.get(category) ?? 0) + 1;
      lastSortNumbers.set(category, inspectionSortNumber);
      return {
        ...source,
        ...target,
        inspectionItemId: crypto.randomUUID(),
        inspectionSortNumber,
      };
    });

    return await tx
      .insert(inspectionItems)
      .values(values)
      .returning(inspectionItemColumns);
  });
