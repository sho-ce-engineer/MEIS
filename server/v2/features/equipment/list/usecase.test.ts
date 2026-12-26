import { beforeEach, describe, expect, it, vi } from 'vitest';

const selectEquipmentRowsMock = vi.fn();
const countEquipmentRowsMock = vi.fn();

vi.mock('./drizzle-repository', () => ({
  selectEquipmentRows: (...args: unknown[]) => selectEquipmentRowsMock(...args),
  countEquipmentRows: (...args: unknown[]) => countEquipmentRowsMock(...args),
}));

const baseParams = {
  facilityCode: 'FAC001',
  page: 2,
  itemsPerPage: 10,
  sortRow: 'equipmentId' as const,
  sortOrder: 'asc' as const,
  search: 'ポンプ',
  filterCriteria: { equipmentStatus: 'active' },
};

describe('listEquipment', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    countEquipmentRowsMock.mockResolvedValue(1);
  });

  it('DBから取得した行をitemsとして返し、購入日を日本時間のyyyy-MM-ddにし、totalを数値で返す', async () => {
    selectEquipmentRowsMock.mockResolvedValue([
      {
        equipmentId: 'EQ001',
        equipmentType: 'Diagnostic',
        equipmentManufacturer: 'MedTech',
        equipmentName: '人工呼吸器A',
        equipmentModel: 'VT100',
        equipmentSerialNumber: 'SN001',
        equipmentStatus: 'active',
        acquisitionDate: '2024-11-08 15:00:00+00',
        equipmentMaintenanceContract: null,
      },
    ]);

    const { listEquipment } = await import('./usecase');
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
    selectEquipmentRowsMock.mockResolvedValue([
      { equipmentId: 'EQ001', acquisitionDate: null },
    ]);

    const { listEquipment } = await import('./usecase');
    const result = await listEquipment(baseParams);

    expect(result.items[0]?.acquisitionDate).toBeNull();
  });

  it('件数は、一覧と同じ条件で数える', async () => {
    selectEquipmentRowsMock.mockResolvedValue([]);

    const { listEquipment } = await import('./usecase');
    await listEquipment(baseParams);

    expect(selectEquipmentRowsMock).toHaveBeenCalledWith(baseParams);
    expect(countEquipmentRowsMock).toHaveBeenCalledWith({
      facilityCode: 'FAC001',
      search: 'ポンプ',
      filterCriteria: { equipmentStatus: 'active' },
    });
  });

  it.each([
    ['一覧', selectEquipmentRowsMock],
    ['件数', countEquipmentRowsMock],
  ])('%sの取得に失敗した場合、エラーをそのまま伝播する', async (_, mock) => {
    selectEquipmentRowsMock.mockResolvedValue([]);
    mock.mockRejectedValue(new Error('DB接続エラー'));

    const { listEquipment } = await import('./usecase');

    await expect(listEquipment(baseParams)).rejects.toThrow('DB接続エラー');
  });
});
