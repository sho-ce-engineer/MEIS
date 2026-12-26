import { describe, expect, it, vi } from 'vitest';
import { reorderInspectionItems } from './usecase';

const updateInspectionItemRowsMock = vi.hoisted(() => vi.fn());

vi.mock('./drizzle-repository', () => ({
  updateInspectionItemRows: updateInspectionItemRowsMock,
}));

const baseParams = {
  facilityCode: 'FAC001',
  updatedItems: {
    外装点検: [
      { inspectionItemId: 'ITEM-001' },
      { inspectionItemId: 'ITEM-002' },
    ],
    機能点検: [{ inspectionItemId: 'ITEM-003' }],
  },
};

describe('reorderInspectionItems', () => {
  it('受け取った条件をそのまま渡す', async () => {
    updateInspectionItemRowsMock.mockResolvedValue(undefined);

    await expect(reorderInspectionItems(baseParams)).resolves.toBeUndefined();
    expect(updateInspectionItemRowsMock).toHaveBeenCalledWith(baseParams);
  });

  it('DBのエラーをそのまま伝播する', async () => {
    updateInspectionItemRowsMock.mockRejectedValue(new Error('DB接続エラー'));

    await expect(reorderInspectionItems(baseParams)).rejects.toThrow(
      'DB接続エラー',
    );
  });
});
