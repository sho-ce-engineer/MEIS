import { beforeEach, describe, expect, it, vi } from 'vitest';
import { updateEquipmentRow } from './drizzle-repository';
import { updateEquipment } from './usecase';

vi.mock('./drizzle-repository');

const baseParams = {
  equipmentId: 'EQ001',
  equipmentName: '人工呼吸器A',
  facilityCode: 'FAC001',
};

describe('updateEquipment', () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it('DBから取得した結果をそのまま返す', async () => {
    const result = {
      id: 1,
      loanStatus: null,
      equipmentId: 'EQ001',
      equipmentName: '人工呼吸器A',
      equipmentModel: null,
      equipmentManufacturer: null,
      equipmentSerialNumber: null,
      equipmentType: null,
      facilityCode: 'FAC001',
      acquisitionDate: null,
      equipmentIsActive: true,
      equipmentNotes: null,
      equipmentMaintenanceContract: null,
      equipmentStorageLocation: null,
      createdAt: null,
      updatedAt: '2026-12-26 00:00:00+00',
    };
    vi.mocked(updateEquipmentRow).mockResolvedValue(result);

    await expect(updateEquipment(baseParams)).resolves.toEqual(result);
    expect(updateEquipmentRow).toHaveBeenCalledWith(baseParams);
  });

  it('該当行が無い場合、undefinedを返す', async () => {
    vi.mocked(updateEquipmentRow).mockResolvedValue(undefined as never);

    await expect(updateEquipment(baseParams)).resolves.toBeUndefined();
  });

  it('DBクエリが失敗した場合、エラーをそのまま伝播する', async () => {
    vi.mocked(updateEquipmentRow).mockRejectedValue(new Error('DB接続エラー'));

    await expect(updateEquipment(baseParams)).rejects.toThrow('DB接続エラー');
  });
});
