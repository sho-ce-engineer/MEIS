import { beforeEach, describe, expect, it, vi } from 'vitest';
import { listUsers } from './usecase';

const { selectUserRowsMock, countUserRowsMock } = vi.hoisted(() => ({
  selectUserRowsMock: vi.fn(),
  countUserRowsMock: vi.fn(),
}));

vi.mock('./drizzle-repository', () => ({
  selectUserRows: selectUserRowsMock,
  countUserRows: countUserRowsMock,
}));

const baseParams = {
  facilityCode: 'FAC001',
  page: 1,
  itemsPerPage: 10,
  sortRow: 'userName',
  sortOrder: 'asc',
} as const;

beforeEach(() => {
  vi.resetAllMocks();
});

describe('listUsers', () => {
  it('取得した行をitems、施設の全件数をtotalとして返す', async () => {
    const rows = [
      { userId: 'user-1', userName: '山田太郎', userRole: 'admin' },
    ];
    selectUserRowsMock.mockResolvedValue(rows);
    countUserRowsMock.mockResolvedValue(12);

    expect(await listUsers(baseParams)).toEqual({ items: rows, total: 12 });
    expect(selectUserRowsMock).toHaveBeenCalledWith(baseParams);
    expect(countUserRowsMock).toHaveBeenCalledWith({ facilityCode: 'FAC001' });
  });

  it('該当ユーザーが無い場合、空配列とtotal 0を返す', async () => {
    selectUserRowsMock.mockResolvedValue([]);
    countUserRowsMock.mockResolvedValue(0);

    expect(await listUsers(baseParams)).toEqual({ items: [], total: 0 });
  });

  it('問い合わせが失敗した場合、エラーをそのまま伝播する', async () => {
    selectUserRowsMock.mockRejectedValue(new Error('DB接続エラー'));

    await expect(listUsers(baseParams)).rejects.toThrow('DB接続エラー');
  });
});
