import { beforeEach, describe, expect, it, vi } from 'vitest';
import { deleteIssueRow } from './drizzle-repository';
import { deleteIssue } from './usecase';

vi.mock('./drizzle-repository');

const baseParams = {
  facilityCode: 'FAC001',
  issueId: 'FAC001IssueId20260914000000R123456',
};

describe('deleteIssue', () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it('DB正常応答の場合、施設と報告のIDを渡して削除し、エラーを投げない', async () => {
    await expect(deleteIssue(baseParams)).resolves.toBeUndefined();

    expect(deleteIssueRow).toHaveBeenCalledWith(baseParams);
  });

  it('DBクエリが失敗した場合、エラーをそのまま伝播する', async () => {
    vi.mocked(deleteIssueRow).mockRejectedValue(new Error('DB接続エラー'));

    await expect(deleteIssue(baseParams)).rejects.toThrow('DB接続エラー');
  });
});
