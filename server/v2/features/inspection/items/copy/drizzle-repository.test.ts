import { describe, expect, it, vi } from 'vitest';

const transactionMock = vi.fn();

const UUID_V4 =
  /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

vi.mock('~/server/db', () => ({
  getDb: () => ({
    transaction: (...args: unknown[]) => transactionMock(...args),
  }),
}));

const baseParams = {
  facilityCode: 'FAC001',
  baseEquipmentType: 'Diagnostic',
  baseEquipmentModel: 'CT200',
  baseInspectionType: '日常点検',
  targetEquipmentType: 'Diagnostic',
  targetEquipmentModel: 'CT300',
  targetInspectionType: '日常点検',
};

describe('copyInspectionItemRows', () => {
  it('コピー元の各行を新しいinspection_item_idでINSERTする', async () => {
    const whereMock = vi.fn().mockResolvedValue([
      {
        inspectionItemCategory: '外装点検',
        inspectionItem: 'item-1',
        inspectionItemDescription: 'desc-1',
        inspectionComponentType: 'InspectionCustomCheck',
        inspectionSortNumber: 1,
        min: null,
        max: null,
        suffix: null,
        lowerlimit: null,
        upperlimit: null,
      },
      {
        inspectionItemCategory: '機能点検',
        inspectionItem: 'item-2',
        inspectionItemDescription: 'desc-2',
        inspectionComponentType: 'InspectionCustomNumber',
        inspectionSortNumber: 2,
        min: '0',
        max: '100',
        suffix: null,
        lowerlimit: '10',
        upperlimit: null,
      },
    ]);
    const fromMock = vi.fn().mockReturnValue({ where: whereMock });
    const selectMock = vi.fn().mockReturnValue({ from: fromMock });
    const insertValuesMock = vi.fn().mockResolvedValue(undefined);
    const insertMock = vi.fn().mockReturnValue({ values: insertValuesMock });
    const tx = { select: selectMock, insert: insertMock };

    transactionMock.mockImplementation(
      async (callback: (tx: unknown) => Promise<void>) => {
        await callback(tx);
      },
    );

    const { copyInspectionItemRows } = await import('./drizzle-repository');
    await copyInspectionItemRows(baseParams);

    expect(insertMock).toHaveBeenCalledTimes(2);
    expect(insertValuesMock).toHaveBeenNthCalledWith(
      1,
      expect.objectContaining({
        inspectionItemId: expect.stringMatching(UUID_V4),
        inspectionItemCategory: '外装点検',
        equipmentModel: 'CT300',
        inspectionType: '日常点検',
      }),
    );
    expect(insertValuesMock).toHaveBeenNthCalledWith(
      2,
      expect.objectContaining({
        inspectionItemCategory: '機能点検',
        min: '0',
        max: '100',
      }),
    );
    expect(insertValuesMock.mock.calls[0]?.[0].inspectionItemId).not.toBe(
      insertValuesMock.mock.calls[1]?.[0].inspectionItemId,
    );
  });

  it('トランザクションが失敗した場合、エラーをそのまま伝播する', async () => {
    transactionMock.mockRejectedValue(new Error('DB接続エラー'));

    const { copyInspectionItemRows } = await import('./drizzle-repository');

    await expect(copyInspectionItemRows(baseParams)).rejects.toThrow(
      'DB接続エラー',
    );
  });
});
