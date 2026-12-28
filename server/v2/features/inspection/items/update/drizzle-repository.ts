import { getDb } from '~/server/db';
import { inspectionItems } from '~/server/db/schema';
import {
  type InspectionItemRow,
  inspectionItemColumns,
  lockInspectionItems,
  retireInspectionItemRow,
  selectActiveInspectionItemRowForUpdate,
  selectInspectionItemRows,
  updateSortNumbers,
} from '../drizzle-shared-repository';

export interface ReplaceInspectionItemRowParams {
  facilityCode: string;
  inspectionItemId: string;
  newInspectionItemId: string;
  /** 今の値から、新しい行の値を作る。更新してはいけなければ例外を投げる */
  buildRow: (current: InspectionItemRow) => InspectionItemRow;
}

/**
 * 元の行を片付け、新しいIDの行を同じ並び順の位置に作る。
 * 区分を変えたときは、移った先の区分の末尾に付ける
 */
export const replaceInspectionItemRow = async ({
  facilityCode,
  inspectionItemId,
  newInspectionItemId,
  buildRow,
}: ReplaceInspectionItemRowParams) =>
  await getDb().transaction(async (tx) => {
    await lockInspectionItems(tx, facilityCode);
    const current = await selectActiveInspectionItemRowForUpdate(tx, {
      facilityCode,
      inspectionItemId,
    });
    if (!current) return undefined;

    const next = buildRow(current);
    const siblings = await selectInspectionItemRows(
      {
        facilityCode,
        equipmentModel: current.equipmentModel ?? '',
        inspectionType: current.inspectionType,
      },
      tx,
    );
    const sortedIds = siblings
      .filter(
        (row) => row.inspectionItemCategory === next.inspectionItemCategory,
      )
      .map((row) => row.inspectionItemId);
    const position = sortedIds.indexOf(inspectionItemId);
    if (position === -1) sortedIds.push(newInspectionItemId);
    else sortedIds[position] = newInspectionItemId;

    await retireInspectionItemRow(tx, { facilityCode, inspectionItemId });
    const [row] = await tx
      .insert(inspectionItems)
      .values({
        ...next,
        facilityCode,
        inspectionItemId: newInspectionItemId,
      })
      .returning(inspectionItemColumns);
    await updateSortNumbers(tx, facilityCode, sortedIds);
    return row;
  });
