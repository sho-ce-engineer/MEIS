import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  type DeletionTarget,
  deleteInspectionResultRows,
} from './drizzle-repository';
import { deleteInspectionResults } from './usecase';

vi.mock('./drizzle-repository');

const baseParams = {
  facilityCode: 'FAC001',
  userId: 'USER-001',
  isAdmin: false,
  resultIds: ['RESULT-001', 'RESULT-002'],
};

const mockTargets = (targets: DeletionTarget[]) =>
  vi
    .mocked(deleteInspectionResultRows)
    .mockImplementation(async ({ judge }) => judge(targets));

const own = { userId: 'USER-001', isSavedToday: true };
const others = { userId: 'USER-002', isSavedToday: true };
const expired = { userId: 'USER-001', isSavedToday: false };

describe('deleteInspectionResults', () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it.each([
    ['すべて本人の当日分', [own, own], false, 'deleted'],
    ['他人の分が混ざる', [own, others], false, 'forbidden'],
    ['他人の分が混ざるが、管理者が消す', [own, others], true, 'deleted'],
    ['当日でない分が混ざる', [own, expired], false, 'expired'],
    ['当日でない分が混ざり、管理者が消す', [own, expired], true, 'expired'],
  ])('%sとき、%sになる', async (_, targets, isAdmin, outcome) => {
    mockTargets(targets);

    expect(await deleteInspectionResults({ ...baseParams, isAdmin })).toBe(
      outcome,
    );
    expect(deleteInspectionResultRows).toHaveBeenCalledWith({
      facilityCode: 'FAC001',
      resultIds: ['RESULT-001', 'RESULT-002'],
      judge: expect.any(Function),
    });
  });

  it('DBクエリが失敗した場合、エラーをそのまま伝播する', async () => {
    vi.mocked(deleteInspectionResultRows).mockRejectedValue(
      new Error('DB接続エラー'),
    );

    await expect(deleteInspectionResults(baseParams)).rejects.toThrow(
      'DB接続エラー',
    );
  });
});
