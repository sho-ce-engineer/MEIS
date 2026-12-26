import { expect, it, vi } from 'vitest';
import { selectUnreadAnnouncementRows } from './drizzle-repository';
import { countUnreadAnnouncements } from './usecase';

vi.mock('./drizzle-repository');

it('未読のお知らせの件数を返す', async () => {
  vi.mocked(selectUnreadAnnouncementRows).mockResolvedValue([
    { id: 1 },
    { id: 2 },
  ]);

  expect(await countUnreadAnnouncements({ userId: 'user-1' })).toBe(2);
  expect(selectUnreadAnnouncementRows).toHaveBeenCalledWith({
    userId: 'user-1',
  });
});

it('DBクエリが失敗した場合、エラーをそのまま伝播する', async () => {
  vi.mocked(selectUnreadAnnouncementRows).mockRejectedValue(
    new Error('DB接続エラー'),
  );

  await expect(countUnreadAnnouncements({ userId: 'user-1' })).rejects.toThrow(
    'DB接続エラー',
  );
});
