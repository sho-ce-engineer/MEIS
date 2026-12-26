import { describe, expect, it, vi } from 'vitest';
import { updateInspectionItem } from './usecase';

const updateInspectionItemRowMock = vi.hoisted(() => vi.fn());

vi.mock('./drizzle-repository', () => ({
  updateInspectionItemRow: updateInspectionItemRowMock,
}));

const baseParams = {
  facilityCode: 'FAC001',
  inspectionItemId: 'ITEM-001',
  inspectionType: '日常点検',
  inspectionItemCategory: '外装点検',
  inspectionItem: 'item-1',
  inspectionComponentType: 'InspectionCustomCheck',
  inspectionSortNumber: 1,
};

describe('updateInspectionItem', () => {
  it('施設と更新する値を渡し、更新後の行を返す', async () => {
    updateInspectionItemRowMock.mockResolvedValue({
      inspectionItemId: 'ITEM-001',
    });

    await expect(updateInspectionItem(baseParams)).resolves.toEqual({
      inspectionItemId: 'ITEM-001',
    });
    expect(updateInspectionItemRowMock).toHaveBeenCalledWith(baseParams);
  });

  it('該当行が無い場合、undefinedを返す', async () => {
    updateInspectionItemRowMock.mockResolvedValue(undefined);

    await expect(updateInspectionItem(baseParams)).resolves.toBeUndefined();
  });

  it('DBのエラーをそのまま伝播する', async () => {
    updateInspectionItemRowMock.mockRejectedValue(new Error('DB接続エラー'));

    await expect(updateInspectionItem(baseParams)).rejects.toThrow(
      'DB接続エラー',
    );
  });
});
