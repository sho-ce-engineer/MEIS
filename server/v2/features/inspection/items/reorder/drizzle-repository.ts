import { getDb } from '~/server/db';
import {
  type InspectionItemGroup,
  lockInspectionItems,
  selectInspectionItemRows,
  updateSortNumbers,
} from '../drizzle-shared-repository';

export interface ReorderInspectionItemRowsParams extends InspectionItemGroup {
  inspectionItemIds: string[];
  /** 今の項目のIDを見て、送られたものと違えば例外を投げる */
  assertUnchanged: (currentIds: string[]) => void;
}

/** 区分ごとに、渡したIDの順で1から番号を振り、並べ替えた後の一覧を返す */
export const reorderInspectionItemRows = async ({
  inspectionItemIds,
  assertUnchanged,
  ...group
}: ReorderInspectionItemRowsParams) =>
  await getDb().transaction(async (tx) => {
    await lockInspectionItems(tx, group.facilityCode);
    const rows = await selectInspectionItemRows(group, tx);
    assertUnchanged(rows.map((row) => row.inspectionItemId));

    const idsByCategory = Map.groupBy(
      inspectionItemIds,
      (id) =>
        rows.find((row) => row.inspectionItemId === id)?.inspectionItemCategory,
    );
    for (const ids of idsByCategory.values()) {
      await updateSortNumbers(tx, group.facilityCode, ids);
    }

    return await selectInspectionItemRows(group, tx);
  });
