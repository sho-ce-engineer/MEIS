import { and, asc, eq, inArray, isNull, max, sql } from 'drizzle-orm';
import { getDb } from '~/server/db';
import {
  facilities,
  inspectionItems,
  inspectionResults,
} from '~/server/db/schema';
import type {
  InspectionItemCategory,
  InspectionType,
} from '~/types/inspection';
import { INSPECTION_ITEM_CATEGORIES } from '../lib/inspection-values';

export type Transaction = Parameters<
  Parameters<ReturnType<typeof getDb>['transaction']>[0]
>[0];

/** 一覧で返す列 */
const listColumns = {
  inspectionItemId: inspectionItems.inspectionItemId,
  inspectionItem: inspectionItems.inspectionItem,
  inspectionItemDescription: inspectionItems.inspectionItemDescription,
  inspectionItemCategory: inspectionItems.inspectionItemCategory,
  inspectionComponentType: inspectionItems.inspectionComponentType,
  suffix: inspectionItems.suffix,
  min: inspectionItems.min,
  max: inspectionItems.max,
  lowerLimit: inspectionItems.lowerLimit,
  upperLimit: inspectionItems.upperLimit,
};

/** 1件で返す列 */
export const inspectionItemColumns = {
  ...listColumns,
  equipmentType: inspectionItems.equipmentType,
  equipmentModel: inspectionItems.equipmentModel,
  inspectionType: inspectionItems.inspectionType,
};

export type InspectionItemRow = Pick<
  typeof inspectionItems.$inferSelect,
  keyof typeof inspectionItemColumns
>;

export interface InspectionItemGroup {
  facilityCode: string;
  equipmentModel: string;
  inspectionType: InspectionType;
}

/** 点検で今使う項目。論理削除した項目は入らない */
const isActiveItemOf = ({
  facilityCode,
  equipmentModel,
  inspectionType,
}: InspectionItemGroup) =>
  and(
    eq(inspectionItems.facilityCode, facilityCode),
    eq(inspectionItems.equipmentModel, equipmentModel),
    eq(inspectionItems.inspectionType, inspectionType),
    isNull(inspectionItems.deletedAt),
  );

/** 区分の順、並び順の番号の順で返す */
export const selectInspectionItemRows = async (
  group: InspectionItemGroup,
  db: Pick<Transaction, 'select'> = getDb(),
) =>
  await db
    .select(listColumns)
    .from(inspectionItems)
    .where(isActiveItemOf(group))
    .orderBy(
      sql`array_position(${sql.param([...INSPECTION_ITEM_CATEGORIES])}::text[], ${inspectionItems.inspectionItemCategory})`,
      asc(inspectionItems.inspectionSortNumber),
      // 前からのデータには、同じ番号の項目がありうる
      asc(inspectionItems.id),
    );

/**
 * 点検項目を書き換える処理を、施設ごとに1つずつ行う。
 * 同時に追加や並べ替えをしても、番号の重なりや、古い一覧での上書きが起きないようにする。
 * 点検結果の保存など、施設を参照するだけの処理は止めない
 */
export const lockInspectionItems = async (
  tx: Transaction,
  facilityCode: string,
) => {
  await tx
    .select({ id: facilities.id })
    .from(facilities)
    .where(eq(facilities.facilityCode, facilityCode))
    .for('no key update');
};

/** 区分ごとの、いちばん大きい並び順の番号 */
export const selectLastSortNumbers = async (
  tx: Transaction,
  group: InspectionItemGroup,
) => {
  const rows = await tx
    .select({
      category: inspectionItems.inspectionItemCategory,
      lastSortNumber: max(inspectionItems.inspectionSortNumber),
    })
    .from(inspectionItems)
    .where(isActiveItemOf(group))
    .groupBy(inspectionItems.inspectionItemCategory);

  return new Map<InspectionItemCategory, number>(
    rows.map(({ category, lastSortNumber }) => [category, lastSortNumber ?? 0]),
  );
};

/** 並び順の番号を、渡した順に1から振る */
export const updateSortNumbers = async (
  tx: Transaction,
  facilityCode: string,
  inspectionItemIds: string[],
) => {
  await tx
    .update(inspectionItems)
    .set({
      inspectionSortNumber: sql`array_position(${sql.param(inspectionItemIds)}::text[], ${inspectionItems.inspectionItemId}::text)`,
    })
    .where(
      and(
        eq(inspectionItems.facilityCode, facilityCode),
        inArray(inspectionItems.inspectionItemId, inspectionItemIds),
      ),
    );
};

export interface InspectionItemKey {
  facilityCode: string;
  inspectionItemId: string;
}

/** 今使っている項目を1件読み、書き換えのためにロックする */
export const selectActiveInspectionItemRowForUpdate = async (
  tx: Transaction,
  { facilityCode, inspectionItemId }: InspectionItemKey,
) => {
  const [row] = await tx
    .select(inspectionItemColumns)
    .from(inspectionItems)
    .where(
      and(
        eq(inspectionItems.facilityCode, facilityCode),
        eq(inspectionItems.inspectionItemId, inspectionItemId),
        isNull(inspectionItems.deletedAt),
      ),
    )
    .for('update');
  return row;
};

/**
 * 点検結果が無ければ行を消してnullを、あれば論理削除してその行を返す。
 * 確認のあとに点検結果が保存されないよう、先に selectActiveInspectionItemRowForUpdate で
 * 対象の行をロックしておく
 */
export const retireInspectionItemRow = async (
  tx: Transaction,
  { facilityCode, inspectionItemId }: InspectionItemKey,
) => {
  const isTarget = and(
    eq(inspectionItems.facilityCode, facilityCode),
    eq(inspectionItems.inspectionItemId, inspectionItemId),
  );
  const [result] = await tx
    .select({ id: inspectionResults.id })
    .from(inspectionResults)
    .where(
      and(
        eq(inspectionResults.facilityCode, facilityCode),
        eq(inspectionResults.inspectionItemId, inspectionItemId),
      ),
    )
    .limit(1);

  if (!result) {
    await tx.delete(inspectionItems).where(isTarget);
    return null;
  }

  const [row] = await tx
    .update(inspectionItems)
    .set({ deletedAt: sql`CURRENT_TIMESTAMP` })
    .where(isTarget)
    .returning(inspectionItemColumns);
  return row ?? null;
};
