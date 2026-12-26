import { beforeEach, describe, expect, it, vi } from 'vitest';
import { countEquipmentRows, selectEquipmentRows } from './drizzle-repository';
import { listEquipment } from './usecase';

vi.mock('./drizzle-repository');

const baseParams = {
  facilityCode: 'FAC001',
  page: 2,
  itemsPerPage: 10,
  sortRow: 'equipmentId' as const,
  sortOrder: 'asc' as const,
  search: 'ポンプ',
  filterCriteria: { equipmentStatus: 'active' },
};

const row = {
  equipmentId: 'EQ001',
  equipmentType: 'Diagnostic',
  equipmentManufacturer: 'MedTech',
  equipmentName: '人工呼吸器A',
  equipmentModel: 'VT100',
  equipmentSerialNumber: 'SN001',
  equipmentStatus: 'active',
  acquisitionDate: '2024-11-08 15:00:00+00',
  equipmentMaintenanceContract: null,
};

describe('listEquipment', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    vi.mocked(countEquipmentRows).mockResolvedValue(1);
  });

  it('DBから取得した行をitemsとして返し、購入日を日本時間のyyyy-MM-ddにし、totalを数値で返す', async () => {
    vi.mocked(selectEquipmentRows).mockResolvedValue([row]);

    const result = await listEquipment(baseParams);

    expect(result.total).toBe(1);
    expect(result.items[0]).toEqual({
      equipmentId: 'EQ001',
      equipmentType: 'Diagnostic',
      equipmentManufacturer: 'MedTech',
      equipmentName: '人工呼吸器A',
      equipmentModel: 'VT100',
      equipmentSerialNumber: 'SN001',
      equipmentStatus: 'active',
      acquisitionDate: '2024-11-09',
      equipmentMaintenanceContract: null,
    });
  });

  it('購入日がnullの場合、nullのまま返す', async () => {
    vi.mocked(selectEquipmentRows).mockResolvedValue([
      { ...row, acquisitionDate: null },
    ]);

    const result = await listEquipment(baseParams);

    expect(result.items[0]?.acquisitionDate).toBeNull();
  });

  it('件数は、一覧と同じ条件で数える', async () => {
    vi.mocked(selectEquipmentRows).mockResolvedValue([]);

    await listEquipment(baseParams);

    expect(selectEquipmentRows).toHaveBeenCalledWith(baseParams);
    expect(countEquipmentRows).toHaveBeenCalledWith({
      facilityCode: 'FAC001',
      search: 'ポンプ',
      filterCriteria: { equipmentStatus: 'active' },
    });
  });

  it('一覧の取得に失敗した場合、エラーをそのまま伝播する', async () => {
    vi.mocked(selectEquipmentRows).mockRejectedValue(new Error('DB接続エラー'));

    await expect(listEquipment(baseParams)).rejects.toThrow('DB接続エラー');
  });

  it('件数の取得に失敗した場合、エラーをそのまま伝播する', async () => {
    vi.mocked(selectEquipmentRows).mockResolvedValue([]);
    vi.mocked(countEquipmentRows).mockRejectedValue(new Error('DB接続エラー'));

    await expect(listEquipment(baseParams)).rejects.toThrow('DB接続エラー');
  });
});
