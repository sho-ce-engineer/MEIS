import { beforeEach, describe, expect, it, vi } from 'vitest';
import { countTodayIssueRows } from './drizzle-repository';
import { countTodayIssues } from './usecase';

vi.mock('./drizzle-repository');

describe('countTodayIssues', () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it('DBから取得したcountをそのまま返す', async () => {
    vi.mocked(countTodayIssueRows).mockResolvedValue(3);

    await expect(countTodayIssues('FAC001')).resolves.toBe(3);
    expect(countTodayIssueRows).toHaveBeenCalledWith('FAC001');
  });

  it('DBクエリが失敗した場合、エラーをそのまま伝播する', async () => {
    vi.mocked(countTodayIssueRows).mockRejectedValue(new Error('DB接続エラー'));

    await expect(countTodayIssues('FAC001')).rejects.toThrow('DB接続エラー');
  });
});
