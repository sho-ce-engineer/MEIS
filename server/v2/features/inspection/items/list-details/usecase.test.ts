import { describe, expect, it, vi } from 'vitest';
import { listInspectionItemDetails } from './usecase';

const selectInspectionItemDetailRowsMock = vi.hoisted(() => vi.fn());

vi.mock('./drizzle-repository', () => ({
  selectInspectionItemDetailRows: selectInspectionItemDetailRowsMock,
}));

const baseParams = {
  facilityCode: 'FAC001',
  inspectionItemIds: ['ITEM-001', 'ITEM-002'],
};

describe('listInspectionItemDetails', () => {
  it('施設と条件を渡し、取得した行をそのまま返す', async () => {
    selectInspectionItemDetailRowsMock.mockResolvedValue([
      { inspectionItemId: 'ITEM-001' },
    ]);

    await expect(listInspectionItemDetails(baseParams)).resolves.toEqual([
      { inspectionItemId: 'ITEM-001' },
    ]);
    expect(selectInspectionItemDetailRowsMock).toHaveBeenCalledWith(baseParams);
  });

  it('DBのエラーをそのまま伝播する', async () => {
    selectInspectionItemDetailRowsMock.mockRejectedValue(
      new Error('DB接続エラー'),
    );

    await expect(listInspectionItemDetails(baseParams)).rejects.toThrow(
      'DB接続エラー',
    );
  });
});
