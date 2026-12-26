import { describe, expect, it, vi } from 'vitest';

const selectEquipmentModelRowsMock = vi.fn();

vi.mock('./drizzle-repository', () => ({
  selectEquipmentModelRows: (...args: unknown[]) =>
    selectEquipmentModelRowsMock(...args),
}));

describe('listEquipmentModels', () => {
  it('受け取った値をそのままrepositoryに渡し、結果をそのまま返す', async () => {
    selectEquipmentModelRowsMock.mockResolvedValue([
      { equipmentModel: 'ModelA' },
    ]);
    const params = { facilityCode: 'FAC001', equipmentType: '人工呼吸器' };

    const { listEquipmentModels } = await import('./usecase');

    await expect(listEquipmentModels(params)).resolves.toEqual([
      { equipmentModel: 'ModelA' },
    ]);
    expect(selectEquipmentModelRowsMock).toHaveBeenCalledWith(params);
  });
});
