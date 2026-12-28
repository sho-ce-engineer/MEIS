import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  countInspectionResultRows,
  selectInspectionResultRows,
} from './drizzle-repository';
import { listInspectionResults } from './usecase';

vi.mock('./drizzle-repository');

const baseParams = {
  facilityCode: 'FAC001',
  page: 1,
  itemsPerPage: 10,
  sortRow: 'inspectionDate' as const,
  sortOrder: 'desc' as const,
  filterCriteria: {},
};

describe('listInspectionResults', () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it('DBから取得した行をitemsとして返し、inspectionDateをJST日付文字列に整形する', async () => {
    const row = {
      equipmentId: 'EQ001',
      equipmentSerialNumber: 'SN001',
      equipmentName: '人工呼吸器',
      equipmentModel: 'MODEL-A',
      equipmentManufacturer: 'MAKER-A',
      // 日本時間では翌日の0:00
      inspectionDate: '2026-09-13T15:00:00.000Z',
      userId: 'USER001',
      userName: 'テストユーザー',
      inspectionType: 'periodic' as const,
      inspectionResults: {
        ITEM001: { resultId: 'R001', result: '正常', notes: null },
      },
    };
    vi.mocked(selectInspectionResultRows).mockResolvedValue([row]);
    vi.mocked(countInspectionResultRows).mockResolvedValue(1);

    await expect(listInspectionResults(baseParams)).resolves.toEqual({
      items: [{ ...row, inspectionDate: '2026-09-14' }],
      total: 1,
    });
    expect(selectInspectionResultRows).toHaveBeenCalledWith(baseParams);
    expect(countInspectionResultRows).toHaveBeenCalledWith(baseParams);
  });

  it('DBクエリが失敗した場合、エラーをそのまま伝播する', async () => {
    vi.mocked(selectInspectionResultRows).mockRejectedValue(
      new Error('DB接続エラー'),
    );

    await expect(listInspectionResults(baseParams)).rejects.toThrow(
      'DB接続エラー',
    );
  });
});
