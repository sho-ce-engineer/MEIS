import { beforeEach, describe, expect, it, vi } from 'vitest';
import { selectEquipmentRow } from './drizzle-repository';
import { getEquipment } from './usecase';

vi.mock('./drizzle-repository');

const baseParams = { facilityCode: 'FAC001', equipmentId: 'EQ001' };

const row = {
  equipmentId: 'EQ001',
  equipmentName: '人工呼吸器A',
  equipmentModel: 'VT100',
  equipmentManufacturer: 'MedTech',
  equipmentSerialNumber: 'SN-12345',
  equipmentType: '人工呼吸器',
  acquisitionDate: '2024-11-08 15:00:00+00',
  equipmentStatus: 'active',
  equipmentNotes: null,
  equipmentMaintenanceContract: null,
  equipmentStorageLocation: null,
};

describe('getEquipment', () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it('DBから取得した行を、購入日を日本時間のyyyy-MM-ddにして返す', async () => {
    vi.mocked(selectEquipmentRow).mockResolvedValue(row);

    await expect(getEquipment(baseParams)).resolves.toEqual({
      ...row,
      acquisitionDate: '2024-11-09',
    });
    expect(selectEquipmentRow).toHaveBeenCalledWith(baseParams);
  });

  it('購入日がnullの場合、nullのまま返す', async () => {
    vi.mocked(selectEquipmentRow).mockResolvedValue({
      ...row,
      acquisitionDate: null,
    });

    await expect(getEquipment(baseParams)).resolves.toMatchObject({
      acquisitionDate: null,
    });
  });

  it('該当行が無い場合、NOT_FOUNDを投げる', async () => {
    vi.mocked(selectEquipmentRow).mockResolvedValue(undefined as never);

    await expect(getEquipment(baseParams)).rejects.toMatchObject({
      apiError: { code: 'NOT_FOUND' },
    });
  });

  it('DBクエリが失敗した場合、エラーをそのまま伝播する', async () => {
    vi.mocked(selectEquipmentRow).mockRejectedValue(new Error('DB接続エラー'));

    await expect(getEquipment(baseParams)).rejects.toThrow('DB接続エラー');
  });
});
