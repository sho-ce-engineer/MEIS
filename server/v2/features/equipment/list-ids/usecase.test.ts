import { beforeEach, describe, expect, it, vi } from 'vitest';
import { selectCandidateValues } from '../drizzle-shared-repository';
import { listEquipmentIds } from './usecase';

vi.mock('../drizzle-shared-repository');

const baseParams = {
  facilityCode: 'FAC001',
  equipmentStatus: ['active' as const],
};

describe('listEquipmentIds', () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it('equipmentIdの列の値を、itemsとして返す', async () => {
    vi.mocked(selectCandidateValues).mockResolvedValue(['EQ001']);

    await expect(listEquipmentIds(baseParams)).resolves.toEqual({
      items: ['EQ001'],
    });
    expect(selectCandidateValues).toHaveBeenCalledWith({
      ...baseParams,
      column: 'equipmentId',
    });
  });

  it('DBクエリが失敗した場合、エラーをそのまま伝播する', async () => {
    vi.mocked(selectCandidateValues).mockRejectedValue(
      new Error('DB接続エラー'),
    );

    await expect(listEquipmentIds(baseParams)).rejects.toThrow('DB接続エラー');
  });
});
