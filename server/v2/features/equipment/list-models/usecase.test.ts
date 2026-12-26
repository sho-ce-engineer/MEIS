import { beforeEach, describe, expect, it, vi } from 'vitest';
import { selectEquipmentModelRows } from './drizzle-repository';
import { listEquipmentModels } from './usecase';

vi.mock('./drizzle-repository');

const baseParams = { facilityCode: 'FAC001', equipmentType: '人工呼吸器' };

describe('listEquipmentModels', () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it('DBから取得した結果をそのまま返す', async () => {
    const result = [{ equipmentModel: 'ModelA' }];
    vi.mocked(selectEquipmentModelRows).mockResolvedValue(result);

    await expect(listEquipmentModels(baseParams)).resolves.toEqual(result);
    expect(selectEquipmentModelRows).toHaveBeenCalledWith(baseParams);
  });

  it('DBクエリが失敗した場合、エラーをそのまま伝播する', async () => {
    vi.mocked(selectEquipmentModelRows).mockRejectedValue(
      new Error('DB接続エラー'),
    );

    await expect(listEquipmentModels(baseParams)).rejects.toThrow(
      'DB接続エラー',
    );
  });
});
