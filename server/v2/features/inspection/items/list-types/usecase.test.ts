import { expect, it, vi } from 'vitest';
import { selectInspectionTypes } from './drizzle-repository';
import { listInspectionTypes } from './usecase';

vi.mock('./drizzle-repository');

it('施設と型番を渡し、点検の種類をitemsとして返す', async () => {
  vi.mocked(selectInspectionTypes).mockResolvedValue(['daily', 'periodic']);
  const params = { facilityCode: 'FAC001', equipmentModel: 'TE-171' };

  await expect(listInspectionTypes(params)).resolves.toEqual({
    items: ['daily', 'periodic'],
  });
  expect(selectInspectionTypes).toHaveBeenCalledWith(params);
});
