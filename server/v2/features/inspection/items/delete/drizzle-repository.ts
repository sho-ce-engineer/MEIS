import { and, eq } from 'drizzle-orm';
import { getDb } from '~/server/db';
import { inspectionItems } from '~/server/db/schema';

export interface DeleteInspectionItemRowParams {
  facilityCode: string;
  inspectionItemId: string;
}

export async function deleteInspectionItemRow({
  facilityCode,
  inspectionItemId,
}: DeleteInspectionItemRowParams) {
  await getDb()
    .delete(inspectionItems)
    .where(
      and(
        eq(inspectionItems.facilityCode, facilityCode),
        eq(inspectionItems.inspectionItemId, inspectionItemId),
      ),
    );
}
