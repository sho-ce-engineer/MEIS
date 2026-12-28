import { getDb } from '~/server/db';
import {
  type InspectionItemKey,
  lockInspectionItems,
  retireInspectionItemRow,
  selectActiveInspectionItemRowForUpdate,
} from '../drizzle-shared-repository';

export type DeleteInspectionItemRowParams = InspectionItemKey;

export const deleteInspectionItemRow = async (
  params: DeleteInspectionItemRowParams,
) =>
  await getDb().transaction(async (tx) => {
    await lockInspectionItems(tx, params.facilityCode);
    const row = await selectActiveInspectionItemRowForUpdate(tx, params);
    if (!row) return 'not_found';

    return await retireInspectionItemRow(tx, params);
  });
