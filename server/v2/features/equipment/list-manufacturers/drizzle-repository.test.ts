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

describe('selectEquipmentManufacturerRows', () => {
  it('DBから取得した行をそのまま返す', async () => {
    const whereMock = vi
      .fn()
      .mockResolvedValue([{ equipmentManufacturer: 'メーカーA' }]);
    const fromMock = vi.fn().mockReturnValue({ where: whereMock });
    selectDistinctMock.mockReturnValue({ from: fromMock });

    const { selectEquipmentManufacturerRows } = await import(
      './drizzle-repository'
    );

    await expect(selectEquipmentManufacturerRows(baseParams)).resolves.toEqual([
      { equipmentManufacturer: 'メーカーA' },
    ]);
  });

  it('DBクエリが失敗した場合、エラーをそのまま伝播する', async () => {
    const whereMock = vi.fn().mockRejectedValue(new Error('DB接続エラー'));
    const fromMock = vi.fn().mockReturnValue({ where: whereMock });
    selectDistinctMock.mockReturnValue({ from: fromMock });

    const { selectEquipmentManufacturerRows } = await import(
      './drizzle-repository'
    );

    await expect(selectEquipmentManufacturerRows(baseParams)).rejects.toThrow(
      'DB接続エラー',
    );
  });
});
