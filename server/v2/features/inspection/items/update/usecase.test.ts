import { beforeEach, describe, expect, it, vi } from 'vitest';
import { replaceInspectionItemRow } from './drizzle-repository';
import { updateInspectionItem } from './usecase';

vi.mock('./drizzle-repository');

const current = {
  inspectionItemId: 'ITEM-001',
  equipmentType: '輸液ポンプ',
  equipmentModel: 'TE-171',
  inspectionType: 'daily',
  inspectionItemCategory: 'measurement',
  inspectionItem: '流量',
  inspectionItemDescription: null,
  inspectionComponentType: 'number',
  suffix: 'mL/h',
  min: 0,
  max: 200,
  lowerLimit: null,
  upperLimit: null,
} as const;
const key = { facilityCode: 'FAC001', inspectionItemId: 'ITEM-001' };

describe('updateInspectionItem', () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it('今の値に送られた項目を重ねた行を、新しいIDで作り直す', async () => {
    vi.mocked(replaceInspectionItemRow).mockImplementation(
      async ({ buildRow }) => buildRow(current),
    );

    await expect(
      updateInspectionItem({ ...key, fields: { inspectionItem: '変更後' } }),
    ).resolves.toEqual({ ...current, inspectionItem: '変更後' });

    const [params] = vi.mocked(replaceInspectionItemRow).mock.calls[0] ?? [];
    expect(params).toMatchObject(key);
    expect(params?.newInspectionItemId).toMatch(/^[0-9a-f-]{36}$/);
  });

  it('該当行が無い場合、NOT_FOUNDを投げる', async () => {
    vi.mocked(replaceInspectionItemRow).mockResolvedValue(undefined);

    await expect(
      updateInspectionItem({ ...key, fields: { inspectionItem: '変更後' } }),
    ).rejects.toMatchObject({ apiError: { code: 'NOT_FOUND' } });
  });
});
