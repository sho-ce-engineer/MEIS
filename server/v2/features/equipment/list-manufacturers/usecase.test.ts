import { describe, expect, it, vi } from 'vitest';

const selectEquipmentManufacturerRowsMock = vi.fn();

vi.mock('./drizzle-repository', () => ({
  selectEquipmentManufacturerRows: (...args: unknown[]) =>
    selectEquipmentManufacturerRowsMock(...args),
}));

describe('listEquipmentManufacturers', () => {
  it('受け取った値をそのままrepositoryに渡し、結果をそのまま返す', async () => {
    selectEquipmentManufacturerRowsMock.mockResolvedValue([
      { equipmentManufacturer: 'メーカーA' },
    ]);
    const params = { facilityCode: 'FAC001' };

    const { listEquipmentManufacturers } = await import('./usecase');

    await expect(listEquipmentManufacturers(params)).resolves.toEqual([
      { equipmentManufacturer: 'メーカーA' },
    ]);
    expect(selectEquipmentManufacturerRowsMock).toHaveBeenCalledWith(params);
  });
});
