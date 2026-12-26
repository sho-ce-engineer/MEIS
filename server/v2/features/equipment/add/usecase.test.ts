import { describe, expect, it, vi } from 'vitest';

const insertEquipmentRowMock = vi.fn();

vi.mock('./drizzle-repository', () => ({
  insertEquipmentRow: (...args: unknown[]) => insertEquipmentRowMock(...args),
}));

describe('addEquipment', () => {
  it('受け取った値をそのままrepositoryに渡す', async () => {
    insertEquipmentRowMock.mockResolvedValue(undefined);
    const params = {
      equipmentId: 'EQ001',
      equipmentName: '人工呼吸器A',
      facilityCode: 'FAC001',
    };

    const { addEquipment } = await import('./usecase');

    await addEquipment(params);
    expect(insertEquipmentRowMock).toHaveBeenCalledWith(params);
  });
});
