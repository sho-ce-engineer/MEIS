import { describe, expect, it, vi } from 'vitest';

const insertNewEquipmentRowsMock = vi.fn();

vi.mock('./drizzle-repository', () => ({
  insertNewEquipmentRows: (...args: unknown[]) =>
    insertNewEquipmentRowsMock(...args),
}));

describe('importEquipment', () => {
  it('受け取った値をそのままrepositoryに渡す', async () => {
    insertNewEquipmentRowsMock.mockResolvedValue(undefined);
    const params = {
      facilityCode: 'FAC001',
      ledgerData: [{ equipmentId: 'EQ001', equipmentName: '人工呼吸器A' }],
    };

    const { importEquipment } = await import('./usecase');

    await importEquipment(params);
    expect(insertNewEquipmentRowsMock).toHaveBeenCalledWith(params);
  });
});
