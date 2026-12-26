import { beforeEach, describe, expect, it, vi } from 'vitest';
import { selectEquipmentRow } from './drizzle-repository';
import { getEquipment } from './usecase';

vi.mock('./drizzle-repository');

const baseParams = { facilityCode: 'FAC001', equipmentId: 'EQ001' };

describe('getEquipment', () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it('DBから取得した結果をそのまま返す', async () => {
    const result = {
      equipmentName: '人工呼吸器A',
      equipmentModel: 'VT100',
      equipmentSerialNumber: 'SN-12345',
      equipmentType: 'Diagnostic',
    };
    vi.mocked(selectEquipmentRow).mockResolvedValue(result);

    await expect(getEquipment(baseParams)).resolves.toEqual(result);
    expect(selectEquipmentRow).toHaveBeenCalledWith(baseParams);
  });

  it('該当行が無い場合、undefinedを返す', async () => {
    vi.mocked(selectEquipmentRow).mockResolvedValue(undefined as never);

    await expect(getEquipment(baseParams)).resolves.toBeUndefined();
  });

  it('DBクエリが失敗した場合、エラーをそのまま伝播する', async () => {
    vi.mocked(selectEquipmentRow).mockRejectedValue(new Error('DB接続エラー'));

    await expect(getEquipment(baseParams)).rejects.toThrow('DB接続エラー');
  });
});
