import { beforeEach, describe, expect, it, vi } from 'vitest';
import { insertIssueRow } from './drizzle-repository';
import { addIssue } from './usecase';

vi.mock('./drizzle-repository');

const UUID_V4 =
  /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

const baseParams = {
  facilityCode: 'FAC001',
  reportedDate: '2026-09-14T11:55:51.756Z',
  reporter: 'reporter-1',
  location: 'location-1',
  description: 'description-1',
  equipmentId: 'EQ001',
};

describe('addIssue', () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it('DB正常応答の場合、UUIDのissue_idでINSERTする', async () => {
    await addIssue(baseParams);

    expect(insertIssueRow).toHaveBeenCalledWith({
      ...baseParams,
      issueId: expect.stringMatching(UUID_V4),
    });
  });

  it('DBクエリが失敗した場合、エラーをそのまま伝播する', async () => {
    vi.mocked(insertIssueRow).mockRejectedValue(new Error('DB接続エラー'));

    await expect(addIssue(baseParams)).rejects.toThrow('DB接続エラー');
  });
});
