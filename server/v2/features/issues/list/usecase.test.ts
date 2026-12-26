import { beforeEach, describe, expect, it, vi } from 'vitest';
import { countIssueRows, selectIssueRows } from './drizzle-repository';
import { listIssues } from './usecase';

vi.mock('./drizzle-repository');

const baseParams = {
  page: 1,
  itemsPerPage: 10,
  sortRow: 'reportedDate' as const,
  sortOrder: 'desc' as const,
  filterCriteria: {},
  facilityCode: 'FAC001',
};

describe('listIssues', () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it('DBから取得した行をitemsとして返し、reportedDateをJST日付文字列に整形する', async () => {
    const row = {
      issueId: 'FAC001IssueId20260914000000R123456',
      // 日本時間では翌日の0:00
      reportedDate: '2026-09-13T15:00:00.000Z',
      reporter: 'reporter-1',
      equipmentId: 'EQ001',
      location: 'loc-1',
      description: 'desc-1',
    };
    vi.mocked(selectIssueRows).mockResolvedValue([row]);
    vi.mocked(countIssueRows).mockResolvedValue(1);

    const result = await listIssues(baseParams);

    expect(result).toEqual({
      items: [{ ...row, reportedDate: '2026-09-14' }],
      total: 1,
    });
    expect(selectIssueRows).toHaveBeenCalledWith(baseParams);
    expect(countIssueRows).toHaveBeenCalledWith(baseParams);
  });

  it('DBクエリが失敗した場合、エラーをそのまま伝播する', async () => {
    vi.mocked(selectIssueRows).mockRejectedValue(new Error('DB接続エラー'));

    await expect(listIssues(baseParams)).rejects.toThrow('DB接続エラー');
  });
});
