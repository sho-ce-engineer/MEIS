import { beforeEach, describe, expect, it, vi } from 'vitest';
import { countInspectionResultRows } from './drizzle-repository';
import { countInspectionResults } from './usecase';

vi.mock('./drizzle-repository');

const baseParams = {
  facilityCode: 'FAC001',
  jpyDate: '2026-09-14',
};

describe('countInspectionResults', () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it('DBから取得した件数をそのまま返す', async () => {
    vi.mocked(countInspectionResultRows).mockResolvedValue(3);

    await expect(countInspectionResults(baseParams)).resolves.toBe(3);
    expect(countInspectionResultRows).toHaveBeenCalledWith(baseParams);
  });

  it('DBクエリが失敗した場合、エラーをそのまま伝播する', async () => {
    vi.mocked(countInspectionResultRows).mockRejectedValue(
      new Error('DB接続エラー'),
    );

    await expect(countInspectionResults(baseParams)).rejects.toThrow(
      'DB接続エラー',
    );
  });
});
