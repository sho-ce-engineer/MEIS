import { describe, expect, it, vi } from 'vitest';
import {
  insertInspectionItemRow,
  selectMaxSortNumber,
} from './drizzle-repository';

const { selectMock, insertMock } = vi.hoisted(() => ({
  selectMock: vi.fn(),
  insertMock: vi.fn(),
}));

vi.mock('~/server/db', () => ({
  getDb: () => ({ select: selectMock, insert: insertMock }),
}));

describe('selectMaxSortNumber', () => {
  const params = {
    facilityCode: 'FAC001',
    inspectionItemCategory: '外装点検',
    equipmentModel: 'CT200',
  };

  const mockResult = (result: Promise<unknown>) => {
    const whereMock = vi.fn().mockReturnValue(result);
    const fromMock = vi.fn().mockReturnValue({ where: whereMock });
    selectMock.mockReturnValue({ from: fromMock });
  };

  it('並び順の最大値を返す', async () => {
    mockResult(Promise.resolve([{ maxSortNumber: 2 }]));

    await expect(selectMaxSortNumber(params)).resolves.toBe(2);
  });

  it('既存アイテムが無い場合、nullを返す', async () => {
    mockResult(Promise.resolve([{ maxSortNumber: null }]));

    await expect(selectMaxSortNumber(params)).resolves.toBeNull();
  });

  it('DBクエリが失敗した場合、エラーをそのまま伝播する', async () => {
    mockResult(Promise.reject(new Error('DB接続エラー')));

    await expect(selectMaxSortNumber(params)).rejects.toThrow('DB接続エラー');
  });
});

describe('insertInspectionItemRow', () => {
  const params = {
    facilityCode: 'FAC001',
    inspectionItemId: 'ITEM-NEW',
    inspectionType: '日常点検',
    inspectionItemCategory: '外装点検',
    inspectionItem: 'item-1',
    inspectionComponentType: 'InspectionCustomCheck',
    equipmentType: 'Diagnostic',
    equipmentModel: 'CT200',
    inspectionSortNumber: 3,
  };

  it('数値項目を列の型に変換してINSERTし、追加した行を返す', async () => {
    const row = { inspectionItemId: 'ITEM-NEW', inspectionSortNumber: 3 };
    const returningMock = vi.fn().mockResolvedValue([row]);
    const valuesMock = vi.fn().mockReturnValue({ returning: returningMock });
    insertMock.mockReturnValue({ values: valuesMock });

    await expect(
      insertInspectionItemRow({
        ...params,
        min: 0,
        max: '100',
        lowerLimit: null,
      }),
    ).resolves.toEqual(row);

    expect(valuesMock).toHaveBeenCalledWith(
      expect.objectContaining({
        inspectionItemId: 'ITEM-NEW',
        inspectionSortNumber: 3,
        min: '0',
        max: '100',
        lowerlimit: null,
        upperlimit: null,
      }),
    );
  });

  it('DBクエリが失敗した場合、エラーをそのまま伝播する', async () => {
    const returningMock = vi.fn().mockRejectedValue(new Error('DB接続エラー'));
    const valuesMock = vi.fn().mockReturnValue({ returning: returningMock });
    insertMock.mockReturnValue({ values: valuesMock });

    await expect(insertInspectionItemRow(params)).rejects.toThrow(
      'DB接続エラー',
    );
  });
});
