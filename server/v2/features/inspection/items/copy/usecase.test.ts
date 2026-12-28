import { beforeEach, describe, expect, it, vi } from 'vitest';
import { copyInspectionItemRows } from './drizzle-repository';
import { copyInspectionItems } from './usecase';

vi.mock('./drizzle-repository');

const params = {
  facilityCode: 'FAC001',
  inspectionItemIds: ['ITEM-001', 'ITEM-002'],
  targetEquipmentType: '輸液ポンプ',
  targetEquipmentModel: 'TE-351',
  targetInspectionType: 'daily',
} as const;

const copyWhenFound = (foundIds: string[]) => {
  vi.mocked(copyInspectionItemRows).mockImplementation(
    async ({ assertCopyable }) => {
      assertCopyable(foundIds);
      return [];
    },
  );
  return copyInspectionItems({
    ...params,
    inspectionItemIds: [...params.inspectionItemIds],
  });
};

describe('copyInspectionItems', () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it('全部見つかれば、作った項目をitemsとして返す', async () => {
    await expect(copyWhenFound(['ITEM-002', 'ITEM-001'])).resolves.toEqual({
      items: [],
    });
  });

  it('見つからない項目があれば、そのIDを付けて止める', async () => {
    await expect(copyWhenFound(['ITEM-001'])).rejects.toMatchObject({
      apiError: {
        code: 'INSPECTION_ITEM_UNAVAILABLE',
        details: { inspectionItemIds: ['ITEM-002'] },
      },
    });
  });
});
