import { expect, it, vi } from 'vitest';
import { getInspectionItem } from './usecase';

const selectInspectionItemRowMock = vi.hoisted(() => vi.fn());

vi.mock('./drizzle-repository', () => ({
  selectInspectionItemRow: selectInspectionItemRowMock,
}));

it('該当行が無い場合、NOT_FOUNDを投げる', async () => {
  selectInspectionItemRowMock.mockResolvedValue(undefined);

  await expect(
    getInspectionItem({ facilityCode: 'FAC001', inspectionItemId: '無い' }),
  ).rejects.toMatchObject({ apiError: { code: 'NOT_FOUND' } });
});
