import { describe, expect, it, vi } from 'vitest';
import { deleteInspectionItem } from './usecase';

const deleteInspectionItemRowMock = vi.hoisted(() => vi.fn());

vi.mock('./drizzle-repository', () => ({
  deleteInspectionItemRow: deleteInspectionItemRowMock,
}));

const baseParams = {
  facilityCode: 'FAC001',
  inspectionItemId: 'FAC001InspItemId20260914000000R123456',
};

describe('deleteInspectionItem', () => {
  it('受け取った条件をそのまま渡す', async () => {
    deleteInspectionItemRowMock.mockResolvedValue(undefined);

    await expect(deleteInspectionItem(baseParams)).resolves.toBeUndefined();
    expect(deleteInspectionItemRowMock).toHaveBeenCalledWith(baseParams);
  });

  it('DBのエラーをそのまま伝播する', async () => {
    deleteInspectionItemRowMock.mockRejectedValue(new Error('DB接続エラー'));

    await expect(deleteInspectionItem(baseParams)).rejects.toThrow(
      'DB接続エラー',
    );
  });
});
