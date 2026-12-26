import { beforeEach, describe, expect, it, vi } from 'vitest';
import { selectCandidateValues } from '../drizzle-shared-repository';
import { listEquipmentManufacturers } from './usecase';

vi.mock('../drizzle-shared-repository');

const baseParams = {
  facilityCode: 'FAC001',
  equipmentStatus: ['active' as const],
};

describe('listEquipmentManufacturers', () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it('equipmentManufacturerの列の値を、itemsとして返す', async () => {
    vi.mocked(selectCandidateValues).mockResolvedValue(['メーカーA']);

    await expect(listEquipmentManufacturers(baseParams)).resolves.toEqual({
      items: ['メーカーA'],
    });
    expect(selectCandidateValues).toHaveBeenCalledWith({
      ...baseParams,
      column: 'equipmentManufacturer',
    });
  });

  it('DBクエリが失敗した場合、エラーをそのまま伝播する', async () => {
    vi.mocked(selectCandidateValues).mockRejectedValue(
      new Error('DB接続エラー'),
    );

    await expect(listEquipmentManufacturers(baseParams)).rejects.toThrow(
      'DB接続エラー',
    );
  });
});
