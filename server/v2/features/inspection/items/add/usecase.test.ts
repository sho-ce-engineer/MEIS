import { describe, expect, it, vi } from 'vitest';
import { addInspectionItem } from './usecase';

const { selectMaxSortNumberMock, insertInspectionItemRowMock } = vi.hoisted(
  () => ({
    selectMaxSortNumberMock: vi.fn(),
    insertInspectionItemRowMock: vi.fn(),
  }),
);

vi.mock('./drizzle-repository', () => ({
  selectMaxSortNumber: selectMaxSortNumberMock,
  insertInspectionItemRow: insertInspectionItemRowMock,
}));

const UUID_V4 =
  /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

const baseParams = {
  facilityCode: 'FAC001',
  inspectionType: '日常点検',
  inspectionItemCategory: '外装点検',
  inspectionItem: 'item-1',
  inspectionComponentType: 'InspectionCustomCheck',
  equipmentType: 'Diagnostic',
  equipmentModel: 'CT200',
};

describe('addInspectionItem', () => {
  it('既存アイテムがある場合、UUIDのIDとMAXのsort_number+1で追加する', async () => {
    selectMaxSortNumberMock.mockResolvedValue(2);
    insertInspectionItemRowMock.mockResolvedValue({
      inspectionItemId: 'ITEM-NEW',
      inspectionSortNumber: 3,
    });

    const result = await addInspectionItem(baseParams);

    expect(selectMaxSortNumberMock).toHaveBeenCalledWith({
      facilityCode: 'FAC001',
      inspectionItemCategory: '外装点検',
      equipmentModel: 'CT200',
    });
    expect(insertInspectionItemRowMock).toHaveBeenCalledWith({
      ...baseParams,
      inspectionItemId: expect.stringMatching(UUID_V4),
      inspectionSortNumber: 3,
    });
    expect(result).toEqual({
      inspectionItemId: 'ITEM-NEW',
      inspectionSortNumber: 3,
    });
  });

  it('既存アイテムが無い場合、sort_number=1で追加する', async () => {
    selectMaxSortNumberMock.mockResolvedValue(null);

    await addInspectionItem(baseParams);

    expect(insertInspectionItemRowMock).toHaveBeenLastCalledWith(
      expect.objectContaining({ inspectionSortNumber: 1 }),
    );
  });

  it('DBのエラーをそのまま伝播する', async () => {
    selectMaxSortNumberMock.mockRejectedValue(new Error('DB接続エラー'));

    await expect(addInspectionItem(baseParams)).rejects.toThrow('DB接続エラー');
  });
});
