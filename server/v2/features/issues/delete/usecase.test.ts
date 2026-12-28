import { beforeEach, describe, expect, it, vi } from 'vitest';
import { selectIssueRow } from '../drizzle-shared-repository';
import { deleteIssueRow } from './drizzle-repository';
import { deleteIssue } from './usecase';

vi.mock('../drizzle-shared-repository');
vi.mock('./drizzle-repository');

const params = {
  facilityCode: 'FAC001',
  issueId: 'issue-1',
  userId: 'user-1',
  isAdmin: false,
};

const row = {
  issueId: 'issue-1',
  respondedAt: '2026-10-16 05:30:00+00',
  reporterUserId: 'user-1',
  reporterName: '田中 太郎',
  equipmentId: 'EQ001',
  equipmentName: '輸液ポンプ',
  equipmentSerialNumber: 'S123',
  location: 'ICU',
  description: '電源が入らない',
  createdAt: '2026-10-16 06:02:11+00',
  isReportedToday: true,
};

describe('deleteIssue', () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it('消せる報告なら、施設と報告のIDを渡して削除する', async () => {
    vi.mocked(selectIssueRow).mockResolvedValue(row);

    await deleteIssue(params);

    expect(deleteIssueRow).toHaveBeenCalledWith({
      facilityCode: 'FAC001',
      issueId: 'issue-1',
    });
  });

  it.each([
    ['NOT_FOUND', undefined],
    ['FORBIDDEN', { ...row, reporterUserId: 'user-2' }],
    ['DELETE_PERIOD_EXPIRED', { ...row, isReportedToday: false }],
  ])('%sのときは削除しない', async (code, found) => {
    vi.mocked(selectIssueRow).mockResolvedValue(found);

    await expect(deleteIssue(params)).rejects.toMatchObject({
      apiError: { code },
    });
    expect(deleteIssueRow).not.toHaveBeenCalled();
  });

  it('DBクエリが失敗した場合、エラーをそのまま伝播する', async () => {
    vi.mocked(selectIssueRow).mockResolvedValue(row);
    vi.mocked(deleteIssueRow).mockRejectedValue(new Error('DB接続エラー'));

    await expect(deleteIssue(params)).rejects.toThrow('DB接続エラー');
  });
});
