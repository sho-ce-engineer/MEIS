import { describe, expect, it, vi } from 'vitest';

const selectEquipmentTypeRowsMock = vi.fn();

vi.mock('./drizzle-repository', () => ({
  selectEquipmentTypeRows: (...args: unknown[]) =>
    selectEquipmentTypeRowsMock(...args),
}));

describe('listEquipmentTypes', () => {
  it('受け取った値をそのままrepositoryに渡し、結果をそのまま返す', async () => {
    selectEquipmentTypeRowsMock.mockResolvedValue([
      { equipmentType: '人工呼吸器' },
    ]);
    const params = { facilityCode: 'FAC001' };

    const { listEquipmentTypes } = await import('./usecase');

    await expect(listEquipmentTypes(params)).resolves.toEqual([
      { equipmentType: '人工呼吸器' },
    ]);
    expect(selectEquipmentTypeRowsMock).toHaveBeenCalledWith(params);
  });
});
