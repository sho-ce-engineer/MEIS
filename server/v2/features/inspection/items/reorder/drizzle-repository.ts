import { and, eq } from 'drizzle-orm';
import { getDb } from '~/server/db';
import { inspectionItems } from '~/server/db/schema';

export interface UpdateInspectionItemRowsParams {
  facilityCode: string;
  updatedItems: Record<string, { inspectionItemId: string }[]>;
}

export async function updateInspectionItemRows({
  facilityCode,
  updatedItems,
}: UpdateInspectionItemRowsParams) {
  await getDb().transaction(async (tx) => {
    for (const items of Object.values(updatedItems)) {
      for (const [i, { inspectionItemId }] of items.entries()) {
        await tx
          .update(inspectionItems)
          .set({ inspectionSortNumber: i + 1 })
          .where(
            and(
              eq(inspectionItems.inspectionItemId, inspectionItemId),
              eq(inspectionItems.facilityCode, facilityCode),
            ),
          );
      }
    }
  });
}
