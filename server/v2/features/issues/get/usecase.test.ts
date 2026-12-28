import { beforeEach, describe, expect, it, vi } from 'vitest';
import { selectIssueRow } from '../drizzle-shared-repository';
import { getIssue } from './usecase';

vi.mock('../drizzle-shared-repository');

const params = {
  facilityCode: 'FAC001',
  issueId: 'issue-1',
  userId: 'user-1',
  isAdmin: false,
};

const issue = {
  issueId: 'issue-1',
  reporterName: '田中 太郎',
  equipmentId: 'EQ001',
  equipmentName: '輸液ポンプ',
  equipmentSerialNumber: 'S123',
  location: 'ICU',
  description: '電源が入らない',
};

const row = {
  ...issue,
  respondedAt: '2026-10-16 05:30:00+00',
  createdAt: '2026-10-16 06:02:11.123+00',
  reporterUserId: 'user-1',
  isReportedToday: true,
};

describe('getIssue', () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it('日時を日本時間の時差付きにし、判断に使う値の代わりにdeletableを返す', async () => {
    vi.mocked(selectIssueRow).mockResolvedValue(row);

    await expect(getIssue(params)).resolves.toEqual({
      ...issue,
      respondedAt: '2026-10-16T14:30:00+09:00',
      createdAt: '2026-10-16T15:02:11+09:00',
      deletable: true,
    });
    expect(selectIssueRow).toHaveBeenCalledWith({
      facilityCode: 'FAC001',
      issueId: 'issue-1',
    });
  });

  it('報告した日時が無い報告は、nullのまま返す', async () => {
    vi.mocked(selectIssueRow).mockResolvedValue({
      ...row,
      createdAt: null,
      isReportedToday: false,
    });

    await expect(getIssue(params)).resolves.toMatchObject({
      createdAt: null,
      deletable: false,
    });
  });

  it('該当行が無い場合、NOT_FOUNDを投げる', async () => {
    vi.mocked(selectIssueRow).mockResolvedValue(undefined);

    await expect(getIssue(params)).rejects.toMatchObject({
      apiError: { code: 'NOT_FOUND' },
    });
  });
});
