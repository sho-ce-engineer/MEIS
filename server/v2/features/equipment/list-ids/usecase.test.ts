import { beforeEach, describe, expect, it, vi } from 'vitest';
import { selectEquipmentIdRows } from './drizzle-repository';
import { listEquipmentIds } from './usecase';

vi.mock('./drizzle-repository');

const baseParams = { facilityCode: 'FAC001' };

describe('listEquipmentIds', () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it('DBから取得した結果をそのまま返す', async () => {
    const result = [{ equipmentId: 'EQ001' }];
    vi.mocked(selectEquipmentIdRows).mockResolvedValue(result);

    await expect(listEquipmentIds(baseParams)).resolves.toEqual(result);
    expect(selectEquipmentIdRows).toHaveBeenCalledWith(baseParams);
  });

  it('DBクエリが失敗した場合、エラーをそのまま伝播する', async () => {
    vi.mocked(selectEquipmentIdRows).mockRejectedValue(
      new Error('DB接続エラー'),
    );

    await expect(listEquipmentIds(baseParams)).rejects.toThrow('DB接続エラー');
  });
});
