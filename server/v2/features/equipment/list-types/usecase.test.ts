import { beforeEach, describe, expect, it, vi } from 'vitest';
import { selectEquipmentTypeRows } from './drizzle-repository';
import { listEquipmentTypes } from './usecase';

vi.mock('./drizzle-repository');

const baseParams = { facilityCode: 'FAC001' };

describe('listEquipmentTypes', () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it('DBから取得した結果をそのまま返す', async () => {
    const result = [{ equipmentType: '人工呼吸器' }];
    vi.mocked(selectEquipmentTypeRows).mockResolvedValue(result);

    await expect(listEquipmentTypes(baseParams)).resolves.toEqual(result);
    expect(selectEquipmentTypeRows).toHaveBeenCalledWith(baseParams);
  });

  it('DBクエリが失敗した場合、エラーをそのまま伝播する', async () => {
    vi.mocked(selectEquipmentTypeRows).mockRejectedValue(
      new Error('DB接続エラー'),
    );

    await expect(listEquipmentTypes(baseParams)).rejects.toThrow(
      'DB接続エラー',
    );
  });
});
