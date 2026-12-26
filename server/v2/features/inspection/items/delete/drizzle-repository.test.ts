import { describe, expect, it, vi } from 'vitest';

const deleteMock = vi.fn();

vi.mock('~/server/db', () => ({
  getDb: () => ({
    delete: (...args: unknown[]) => deleteMock(...args),
  }),
}));

const baseParams = {
  facilityCode: 'FAC001',
  inspectionItemId: 'FAC001InspItemId20260914000000R123456',
};

describe('deleteInspectionItemRow', () => {
  it('DB正常応答の場合、エラーを投げない', async () => {
    const whereMock = vi.fn().mockResolvedValue(undefined);
    deleteMock.mockReturnValue({ where: whereMock });

    const { deleteInspectionItemRow } = await import('./drizzle-repository');

    await expect(deleteInspectionItemRow(baseParams)).resolves.toBeUndefined();
  });

  it('DBクエリが失敗した場合、エラーをそのまま伝播する', async () => {
    const whereMock = vi.fn().mockRejectedValue(new Error('DB接続エラー'));
    deleteMock.mockReturnValue({ where: whereMock });

    const { deleteInspectionItemRow } = await import('./drizzle-repository');

    await expect(deleteInspectionItemRow(baseParams)).rejects.toThrow(
      'DB接続エラー',
    );
  });
});
