import { describe, expect, it, vi } from 'vitest';

const selectEquipmentIdRowsMock = vi.fn();

vi.mock('./drizzle-repository', () => ({
  selectEquipmentIdRows: (...args: unknown[]) =>
    selectEquipmentIdRowsMock(...args),
}));

describe('listEquipmentIds', () => {
  it('受け取った値をそのままrepositoryに渡し、結果をそのまま返す', async () => {
    selectEquipmentIdRowsMock.mockResolvedValue([{ equipmentId: 'EQ001' }]);
    const params = { facilityCode: 'FAC001' };

    const { listEquipmentIds } = await import('./usecase');

    await expect(listEquipmentIds(params)).resolves.toEqual([
      { equipmentId: 'EQ001' },
    ]);
    expect(selectEquipmentIdRowsMock).toHaveBeenCalledWith(params);
  });
});
