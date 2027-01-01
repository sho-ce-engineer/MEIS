import { beforeEach, describe, expect, it, vi } from 'vitest';
import { countIssueRows, selectIssueRows } from './drizzle-repository';
import { listIssues } from './usecase';

vi.mock('./drizzle-repository');

const params = {
  page: 1,
  itemsPerPage: 10,
  sortBy: 'respondedAt' as const,
  sortOrder: 'desc' as const,
  facilityCode: 'FAC001',
};

describe('listIssues', () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it('DBから取得した行を、対応日時を日本時間の時差付きにして返す', async () => {
    const row = {
      issueId: 'issue-1',
      respondedAt: '2026-10-16 05:30:00+00',
      reporterName: '田中 太郎',
      equipmentId: 'EQ001',
      equipmentSerialNumber: 'S123',
      location: 'ICU',
      description: '電源が入らない',
    };
    vi.mocked(selectIssueRows).mockResolvedValue([row]);
    vi.mocked(countIssueRows).mockResolvedValue(1);

    await expect(listIssues(params)).resolves.toEqual({
      items: [{ ...row, respondedAt: '2026-10-16T14:30:00+09:00' }],
      total: 1,
    });
    expect(selectIssueRows).toHaveBeenCalledWith(params);
    expect(countIssueRows).toHaveBeenCalledWith(params);
  });

  it('DBクエリが失敗した場合、エラーをそのまま伝播する', async () => {
    vi.mocked(selectIssueRows).mockRejectedValue(new Error('DB接続エラー'));

    await expect(listIssues(params)).rejects.toThrow('DB接続エラー');
  });
});
