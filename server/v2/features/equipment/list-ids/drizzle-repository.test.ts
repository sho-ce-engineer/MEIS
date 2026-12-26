import { describe, expect, it, vi } from 'vitest';

const selectDistinctMock = vi.fn();

vi.mock('~/server/db', () => ({
  getDb: () => ({
    selectDistinct: (...args: unknown[]) => selectDistinctMock(...args),
  }),
}));

const baseParams = {
  facilityCode: 'FAC001',
};

describe('selectEquipmentIdRows', () => {
  it('DBから取得した行をそのまま返す', async () => {
    const whereMock = vi.fn().mockResolvedValue([{ equipmentId: 'EQ001' }]);
    const fromMock = vi.fn().mockReturnValue({ where: whereMock });
    selectDistinctMock.mockReturnValue({ from: fromMock });

    const { selectEquipmentIdRows } = await import('./drizzle-repository');

    await expect(selectEquipmentIdRows(baseParams)).resolves.toEqual([
      { equipmentId: 'EQ001' },
    ]);
  });

  it('DBクエリが失敗した場合、エラーをそのまま伝播する', async () => {
    const whereMock = vi.fn().mockRejectedValue(new Error('DB接続エラー'));
    const fromMock = vi.fn().mockReturnValue({ where: whereMock });
    selectDistinctMock.mockReturnValue({ from: fromMock });

    const { selectEquipmentIdRows } = await import('./drizzle-repository');

    await expect(selectEquipmentIdRows(baseParams)).rejects.toThrow(
      'DB接続エラー',
    );
  });
});
