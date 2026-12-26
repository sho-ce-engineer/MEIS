import { describe, expect, it, vi } from 'vitest';
import { copyInspectionItems } from './usecase';

const copyInspectionItemRowsMock = vi.hoisted(() => vi.fn());

vi.mock('./drizzle-repository', () => ({
  copyInspectionItemRows: copyInspectionItemRowsMock,
}));

const baseParams = {
  facilityCode: 'FAC001',
  baseEquipmentType: 'Diagnostic',
  baseEquipmentModel: 'CT200',
  baseInspectionType: '日常点検',
  targetEquipmentType: 'Diagnostic',
  targetEquipmentModel: 'CT300',
  targetInspectionType: '日常点検',
};

describe('copyInspectionItems', () => {
  it('受け取った条件をそのまま渡す', async () => {
    copyInspectionItemRowsMock.mockResolvedValue(undefined);

    await expect(copyInspectionItems(baseParams)).resolves.toBeUndefined();
    expect(copyInspectionItemRowsMock).toHaveBeenCalledWith(baseParams);
  });

  it('DBのエラーをそのまま伝播する', async () => {
    copyInspectionItemRowsMock.mockRejectedValue(new Error('DB接続エラー'));

    await expect(copyInspectionItems(baseParams)).rejects.toThrow(
      'DB接続エラー',
    );
  });
});
