import { beforeEach, describe, expect, it, vi } from 'vitest';
import { insertInspectionResultRows } from './drizzle-repository';
import { addInspectionResults } from './usecase';

vi.mock('./drizzle-repository');

const baseParams = {
  facilityCode: 'FAC001',
  userId: 'USER-001',
  results: [
    {
      resultId: 'RESULT-001',
      inspectionItemId: 'ITEM-001',
      equipmentId: 'EQ-001',
      equipmentSerialNumber: 'SN-001',
      result: 55,
      notes: 'note-1',
      inspectionDate: '2026-09-18T12:00:00.000Z',
    },
  ],
};

describe('addInspectionResults', () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it('施設・点検者・結果を渡して保存する', async () => {
    await expect(addInspectionResults(baseParams)).resolves.toBeUndefined();

    expect(insertInspectionResultRows).toHaveBeenCalledWith(baseParams);
  });

  it('DBクエリが失敗した場合、エラーをそのまま伝播する', async () => {
    vi.mocked(insertInspectionResultRows).mockRejectedValue(
      new Error('DB接続エラー'),
    );

    await expect(addInspectionResults(baseParams)).rejects.toThrow(
      'DB接続エラー',
    );
  });
});
