import { beforeEach, describe, expect, it, vi } from 'vitest';
import { reorderInspectionItemRows } from './drizzle-repository';
import { reorderInspectionItems } from './usecase';

vi.mock('./drizzle-repository');

const reorderWhenCurrent = (currentIds: string[]) => {
  vi.mocked(reorderInspectionItemRows).mockImplementation(
    async ({ assertUnchanged }) => {
      assertUnchanged(currentIds);
      return [];
    },
  );
  return reorderInspectionItems({
    facilityCode: 'FAC001',
    equipmentModel: 'TE-171',
    inspectionType: 'daily',
    inspectionItemIds: ['ITEM-002', 'ITEM-001'],
  });
};

describe('reorderInspectionItems', () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it('順番だけが違えば、並べ替えた後の一覧をitemsとして返す', async () => {
    await expect(reorderWhenCurrent(['ITEM-001', 'ITEM-002'])).resolves.toEqual(
      { items: [] },
    );
  });

  it.each([
    ['使えない項目を送った', ['ITEM-001'], ['ITEM-002'], []],
    [
      '送らなかった項目がある',
      ['ITEM-001', 'ITEM-002', 'ITEM-003'],
      [],
      ['ITEM-003'],
    ],
  ])('%s場合、項目の差を付けて止める', async (_, currentIds, stale, missing) => {
    await expect(reorderWhenCurrent(currentIds)).rejects.toMatchObject({
      apiError: {
        code: 'INSPECTION_ITEMS_CHANGED',
        details: {
          staleInspectionItemIds: stale,
          missingInspectionItemIds: missing,
        },
      },
    });
  });
});
