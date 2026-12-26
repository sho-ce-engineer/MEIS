import { beforeEach, describe, expect, it, vi } from 'vitest';
import { selectCandidateValues } from '../drizzle-shared-repository';
import { listEquipmentModels } from './usecase';

vi.mock('../drizzle-shared-repository');

const baseParams = {
  facilityCode: 'FAC001',
  equipmentStatus: ['active' as const],
  equipmentType: '人工呼吸器',
};

describe('listEquipmentModels', () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it('equipmentModelの列の値を、itemsとして返す', async () => {
    vi.mocked(selectCandidateValues).mockResolvedValue(['ModelA']);

    await expect(listEquipmentModels(baseParams)).resolves.toEqual({
      items: ['ModelA'],
    });
    expect(selectCandidateValues).toHaveBeenCalledWith({
      ...baseParams,
      column: 'equipmentModel',
    });
  });

  it('DBクエリが失敗した場合、エラーをそのまま伝播する', async () => {
    vi.mocked(selectCandidateValues).mockRejectedValue(
      new Error('DB接続エラー'),
    );

    await expect(listEquipmentModels(baseParams)).rejects.toThrow(
      'DB接続エラー',
    );
  });
});
