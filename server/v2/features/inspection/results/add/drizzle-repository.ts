import { getDb } from '~/server/db';
import { inspectionResults } from '~/server/db/schema';

export interface InsertInspectionResultItem {
  resultId: string;
  inspectionItemId: string;
  equipmentId: string;
  equipmentSerialNumber: string;
  result: string | number;
  notes?: string;
  inspectionDate: string;
}

export interface InsertInspectionResultRowsParams {
  facilityCode: string;
  userId: string;
  results: InsertInspectionResultItem[];
}

export const insertInspectionResultRows = async ({
  facilityCode,
  userId,
  results,
}: InsertInspectionResultRowsParams) => {
  await getDb().transaction(async (tx) => {
    for (const item of results) {
      await tx.insert(inspectionResults).values({
        resultId: item.resultId,
        facilityCode,
        userId,
        inspectionItemId: item.inspectionItemId,
        equipmentId: item.equipmentId,
        equipmentSerialNumber: item.equipmentSerialNumber,
        result: item.result.toString(),
        inspectionDate: item.inspectionDate,
        resultNotes: item.notes,
      });
    }
  });
};
