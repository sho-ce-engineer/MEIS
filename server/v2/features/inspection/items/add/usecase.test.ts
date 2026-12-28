import { beforeEach, describe, expect, it, vi } from 'vitest';
import { insertInspectionItemRow } from './drizzle-repository';
import { addInspectionItem } from './usecase';

vi.mock('./drizzle-repository');

const baseParams = {
  facilityCode: 'FAC001',
  equipmentType: '輸液ポンプ',
  equipmentModel: 'TE-171',
  inspectionType: 'daily',
  inspectionItemCategory: 'measurement',
  inspectionItem: '流量',
  inspectionComponentType: 'number',
  min: 0,
} as const;

describe('addInspectionItem', () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it('IDを作り、送られなかった数値の項目をnullにして渡す', async () => {
    await addInspectionItem(baseParams);

    expect(insertInspectionItemRow).toHaveBeenCalledWith({
      ...baseParams,
      inspectionItemId: expect.stringMatching(/^[0-9a-f-]{36}$/),
      suffix: null,
      max: null,
      lowerLimit: null,
      upperLimit: null,
    });
  });

  it('数値の項目に誤りがあれば、保存しない', async () => {
    await expect(
      addInspectionItem({ ...baseParams, max: -1 }),
    ).rejects.toMatchObject({ apiError: { code: 'INVALID_INPUT' } });
    expect(insertInspectionItemRow).not.toHaveBeenCalled();
  });
});
