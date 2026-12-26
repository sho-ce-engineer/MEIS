import { describe, expect, it, vi } from 'vitest';
import { listInspectionItems } from './usecase';

const selectInspectionItemRowsMock = vi.hoisted(() => vi.fn());

vi.mock('./drizzle-repository', () => ({
  selectInspectionItemRows: selectInspectionItemRowsMock,
}));

const baseParams = {
  facilityCode: 'FAC001',
  equipmentModel: 'CT200',
  inspectionType: '日常点検',
};

describe('listInspectionItems', () => {
  it('施設と条件を渡し、取得した行をそのまま返す', async () => {
    selectInspectionItemRowsMock.mockResolvedValue([
      { inspectionItemId: 'ITEM-001' },
    ]);

    await expect(listInspectionItems(baseParams)).resolves.toEqual([
      { inspectionItemId: 'ITEM-001' },
    ]);
    expect(selectInspectionItemRowsMock).toHaveBeenCalledWith(baseParams);
  });

  it('DBのエラーをそのまま伝播する', async () => {
    selectInspectionItemRowsMock.mockRejectedValue(new Error('DB接続エラー'));

    await expect(listInspectionItems(baseParams)).rejects.toThrow(
      'DB接続エラー',
    );
  });
});
