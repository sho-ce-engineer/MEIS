import { beforeEach, describe, expect, it, vi } from 'vitest';
import { insertEquipmentRow } from './drizzle-repository';
import { addEquipment } from './usecase';

vi.mock('./drizzle-repository');

const baseParams = {
  equipmentId: 'EQ001',
  equipmentName: '人工呼吸器A',
  facilityCode: 'FAC001',
};

describe('addEquipment', () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it('受け取った値をそのままrepositoryに渡す', async () => {
    await addEquipment(baseParams);
    expect(insertEquipmentRow).toHaveBeenCalledWith(baseParams);
  });

  it('DBクエリが失敗した場合、エラーをそのまま伝播する', async () => {
    vi.mocked(insertEquipmentRow).mockRejectedValue(new Error('DB接続エラー'));

    await expect(addEquipment(baseParams)).rejects.toThrow('DB接続エラー');
  });
});
