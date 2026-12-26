import { describe, expect, it, vi } from 'vitest';

const updateEquipmentRowMock = vi.fn();

vi.mock('./drizzle-repository', () => ({
  updateEquipmentRow: (...args: unknown[]) => updateEquipmentRowMock(...args),
}));

describe('updateEquipment', () => {
  it('受け取った値をそのままrepositoryに渡し、結果をそのまま返す', async () => {
    updateEquipmentRowMock.mockResolvedValue({ equipmentId: 'EQ001' });
    const params = {
      equipmentId: 'EQ001',
      equipmentName: '人工呼吸器A',
      facilityCode: 'FAC001',
    };

    const { updateEquipment } = await import('./usecase');

    await expect(updateEquipment(params)).resolves.toEqual({
      equipmentId: 'EQ001',
    });
    expect(updateEquipmentRowMock).toHaveBeenCalledWith(params);
  });
});
