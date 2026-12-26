import { expect, it, vi } from 'vitest';
import {
  countAnnouncementRows,
  selectAnnouncementRows,
} from './drizzle-repository';
import { listAnnouncements } from './usecase';

vi.mock('./drizzle-repository');

const baseParams = {
  page: 1,
  itemsPerPage: 10,
  sortRow: 'createdAt' as const,
  sortOrder: 'desc' as const,
  userId: 'user-1',
};

it('該当データが0件の場合、itemsは空配列、totalはannouncements全体の件数を返す', async () => {
  vi.mocked(selectAnnouncementRows).mockResolvedValue([]);
  vi.mocked(countAnnouncementRows).mockResolvedValue(5);

  const result = await listAnnouncements(baseParams);

  expect(result.items).toEqual([]);
  expect(result.total).toBe(5);
});

it('DBクエリが失敗した場合、エラーをそのまま伝播する', async () => {
  vi.mocked(selectAnnouncementRows).mockRejectedValue(
    new Error('DB接続エラー'),
  );

  await expect(listAnnouncements(baseParams)).rejects.toThrow('DB接続エラー');
});
