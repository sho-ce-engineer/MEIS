import { expect, it, vi } from 'vitest';
import { selectInspectionItemRows } from '../drizzle-shared-repository';
import { listInspectionItems } from './usecase';

vi.mock('../drizzle-shared-repository');

it('条件をそのまま渡し、0件でも空のitemsを返す', async () => {
  vi.mocked(selectInspectionItemRows).mockResolvedValue([]);
  const params = {
    facilityCode: 'FAC001',
    equipmentModel: 'TE-171',
    inspectionType: 'daily',
  } as const;

  await expect(listInspectionItems(params)).resolves.toEqual({ items: [] });
  expect(selectInspectionItemRows).toHaveBeenCalledWith(params);
});
