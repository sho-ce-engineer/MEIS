import { beforeEach, describe, expect, it, vi } from 'vitest';
import { selectCandidateValues } from '../drizzle-shared-repository';
import { listEquipmentTypes } from './usecase';

vi.mock('../drizzle-shared-repository');

const baseParams = {
  facilityCode: 'FAC001',
  equipmentStatus: ['active' as const],
};

describe('listEquipmentTypes', () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it('equipmentTypeの列の値を、itemsとして返す', async () => {
    vi.mocked(selectCandidateValues).mockResolvedValue(['人工呼吸器']);

    await expect(listEquipmentTypes(baseParams)).resolves.toEqual({
      items: ['人工呼吸器'],
    });
    expect(selectCandidateValues).toHaveBeenCalledWith({
      ...baseParams,
      column: 'equipmentType',
    });
  });

  it('DBクエリが失敗した場合、エラーをそのまま伝播する', async () => {
    vi.mocked(selectCandidateValues).mockRejectedValue(
      new Error('DB接続エラー'),
    );

    await expect(listEquipmentTypes(baseParams)).rejects.toThrow(
      'DB接続エラー',
    );
  });
});
