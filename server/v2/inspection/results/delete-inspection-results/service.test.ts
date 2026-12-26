import { beforeEach, describe, expect, it, vi } from 'vitest';

const transactionMock = vi.fn();

vi.mock('~/server/db', () => ({
  db: {
    transaction: (...args: unknown[]) => transactionMock(...args),
  },
}));

const baseParams = {
  facilityCode: 'FAC001',
  userId: 'USER-001',
  isAdmin: false,
  resultIds: ['RESULT-001', 'RESULT-002'],
};

const deleteMock = vi.fn();

const mockTargets = (targets: { userId: string; isSavedToday: boolean }[]) => {
  const tx = {
    select: () => ({ from: () => ({ where: async () => targets }) }),
    delete: deleteMock,
  };
  transactionMock.mockImplementation((callback: (tx: unknown) => unknown) =>
    callback(tx),
  );
};

const own = { userId: 'USER-001', isSavedToday: true };
const others = { userId: 'USER-002', isSavedToday: true };
const expired = { userId: 'USER-001', isSavedToday: false };

describe('deleteInspectionResults', () => {
  beforeEach(() => {
    transactionMock.mockReset();
    deleteMock.mockReset();
    deleteMock.mockReturnValue({ where: async () => undefined });
  });

  it.each([
    ['すべて本人の当日分', [own, own], false, 'deleted'],
    ['他人の分が混ざる', [own, others], false, 'forbidden'],
    ['他人の分が混ざるが、管理者が消す', [own, others], true, 'deleted'],
    ['当日でない分が混ざる', [own, expired], false, 'expired'],
    ['当日でない分が混ざり、管理者が消す', [own, expired], true, 'expired'],
  ])('%sとき、%sになる', async (_, targets, isAdmin, outcome) => {
    mockTargets(targets);

    const { deleteInspectionResults } = await import('./service');

    expect(await deleteInspectionResults({ ...baseParams, isAdmin })).toBe(
      outcome,
    );
    expect(deleteMock).toHaveBeenCalledTimes(outcome === 'deleted' ? 1 : 0);
  });

  it('DBクエリが失敗した場合、エラーをそのまま伝播する', async () => {
    transactionMock.mockRejectedValue(new Error('DB接続エラー'));

    const { deleteInspectionResults } = await import('./service');

    await expect(deleteInspectionResults(baseParams)).rejects.toThrow(
      'DB接続エラー',
    );
  });
});
