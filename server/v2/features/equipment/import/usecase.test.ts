import { beforeEach, describe, expect, it, vi } from 'vitest';
import { insertNewEquipmentRows } from './drizzle-repository';
import { importEquipment } from './usecase';

vi.mock('./drizzle-repository');

const baseParams = {
  facilityCode: 'FAC001',
  ledgerData: [
    { equipmentId: 'EQ001', equipmentName: '人工呼吸器A' },
    { equipmentId: 'EQ002', equipmentName: '人工呼吸器B' },
  ],
};

describe('importEquipment', () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it('受け取った値をそのままrepositoryに渡す', async () => {
    await importEquipment(baseParams);
    expect(insertNewEquipmentRows).toHaveBeenCalledWith(baseParams);
  });

  it('DBクエリが失敗した場合、エラーをそのまま伝播する', async () => {
    vi.mocked(insertNewEquipmentRows).mockRejectedValue(
      new Error('DB接続エラー'),
    );

    await expect(importEquipment(baseParams)).rejects.toThrow('DB接続エラー');
  });
});
