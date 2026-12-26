import { beforeEach, describe, expect, it, vi } from 'vitest';
import { selectEquipmentManufacturerRows } from './drizzle-repository';
import { listEquipmentManufacturers } from './usecase';

vi.mock('./drizzle-repository');

const baseParams = { facilityCode: 'FAC001' };

describe('listEquipmentManufacturers', () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it('DBから取得した結果をそのまま返す', async () => {
    const result = [{ equipmentManufacturer: 'メーカーA' }];
    vi.mocked(selectEquipmentManufacturerRows).mockResolvedValue(result);

    await expect(listEquipmentManufacturers(baseParams)).resolves.toEqual(
      result,
    );
    expect(selectEquipmentManufacturerRows).toHaveBeenCalledWith(baseParams);
  });

  it('DBクエリが失敗した場合、エラーをそのまま伝播する', async () => {
    vi.mocked(selectEquipmentManufacturerRows).mockRejectedValue(
      new Error('DB接続エラー'),
    );

    await expect(listEquipmentManufacturers(baseParams)).rejects.toThrow(
      'DB接続エラー',
    );
  });
});
