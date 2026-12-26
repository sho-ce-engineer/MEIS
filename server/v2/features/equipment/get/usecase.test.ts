import { describe, expect, it, vi } from 'vitest';

const selectEquipmentRowMock = vi.fn();

vi.mock('./drizzle-repository', () => ({
  selectEquipmentRow: (...args: unknown[]) => selectEquipmentRowMock(...args),
}));

describe('getEquipment', () => {
  it('受け取った値をそのままrepositoryに渡し、結果をそのまま返す', async () => {
    selectEquipmentRowMock.mockResolvedValue({ equipmentName: '人工呼吸器A' });
    const params = { facilityCode: 'FAC001', equipmentId: 'EQ001' };

    const { getEquipment } = await import('./usecase');

    await expect(getEquipment(params)).resolves.toEqual({
      equipmentName: '人工呼吸器A',
    });
    expect(selectEquipmentRowMock).toHaveBeenCalledWith(params);
  });
});
