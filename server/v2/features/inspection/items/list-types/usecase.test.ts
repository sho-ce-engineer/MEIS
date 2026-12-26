import { describe, expect, it, vi } from 'vitest';
import { listInspectionTypes } from './usecase';

const selectInspectionTypeRowsMock = vi.hoisted(() => vi.fn());

vi.mock('./drizzle-repository', () => ({
  selectInspectionTypeRows: selectInspectionTypeRowsMock,
}));

const baseParams = {
  facilityCode: 'FAC001',
  equipmentModel: 'CT200',
};

describe('listInspectionTypes', () => {
  it('施設と条件を渡し、取得した行をそのまま返す', async () => {
    selectInspectionTypeRowsMock.mockResolvedValue([
      { inspectionType: '日常点検' },
    ]);

    await expect(listInspectionTypes(baseParams)).resolves.toEqual([
      { inspectionType: '日常点検' },
    ]);
    expect(selectInspectionTypeRowsMock).toHaveBeenCalledWith(baseParams);
  });

  it('DBのエラーをそのまま伝播する', async () => {
    selectInspectionTypeRowsMock.mockRejectedValue(new Error('DB接続エラー'));

    await expect(listInspectionTypes(baseParams)).rejects.toThrow(
      'DB接続エラー',
    );
  });
});
