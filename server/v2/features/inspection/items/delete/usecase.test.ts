import { expect, it, vi } from 'vitest';
import { deleteInspectionItemRow } from './drizzle-repository';
import { deleteInspectionItem } from './usecase';

vi.mock('./drizzle-repository');

const params = { facilityCode: 'FAC001', inspectionItemId: 'ITEM-001' };

it('行を消した場合、nullを返す', async () => {
  vi.mocked(deleteInspectionItemRow).mockResolvedValue(null);

  await expect(deleteInspectionItem(params)).resolves.toBeNull();
  expect(deleteInspectionItemRow).toHaveBeenCalledWith(params);
});

it('該当行が無い場合、NOT_FOUNDを投げる', async () => {
  vi.mocked(deleteInspectionItemRow).mockResolvedValue('not_found');

  await expect(deleteInspectionItem(params)).rejects.toMatchObject({
    apiError: { code: 'NOT_FOUND' },
  });
});
