import { describe, expect, it, vi } from 'vitest';

const selectDistinctMock = vi.fn();

vi.mock('~/server/db', () => ({
  getDb: () => ({
    selectDistinct: (...args: unknown[]) => selectDistinctMock(...args),
  }),
}));

const baseParams = {
  facilityCode: 'FAC001',
  equipmentModel: 'CT200',
};

describe('selectInspectionTypeRows', () => {
  it('DBから取得した行をそのまま返す', async () => {
    const whereMock = vi
      .fn()
      .mockResolvedValue([{ inspectionType: '日常点検' }]);
    const fromMock = vi.fn().mockReturnValue({ where: whereMock });
    selectDistinctMock.mockReturnValue({ from: fromMock });

    const { selectInspectionTypeRows } = await import('./drizzle-repository');

    await expect(selectInspectionTypeRows(baseParams)).resolves.toEqual([
      { inspectionType: '日常点検' },
    ]);
  });

  it('DBクエリが失敗した場合、エラーをそのまま伝播する', async () => {
    const whereMock = vi.fn().mockRejectedValue(new Error('DB接続エラー'));
    const fromMock = vi.fn().mockReturnValue({ where: whereMock });
    selectDistinctMock.mockReturnValue({ from: fromMock });

    const { selectInspectionTypeRows } = await import('./drizzle-repository');

    await expect(selectInspectionTypeRows(baseParams)).rejects.toThrow(
      'DB接続エラー',
    );
  });
});
