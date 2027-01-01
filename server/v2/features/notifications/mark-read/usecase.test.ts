import { beforeEach, expect, it, vi } from 'vitest';
import { selectAnnouncementRow } from '../drizzle-shared-repository';
import { insertUserNotificationRow } from './drizzle-repository';
import { markAnnouncementAsRead } from './usecase';

vi.mock('../drizzle-shared-repository');
vi.mock('./drizzle-repository');

const params = { userId: 'user-1', announcementId: 1 };
const row = {
  announcementId: 1,
  title: '題',
  message: '本文',
  importanceLevel: 'normal',
  createdAt: '2026-04-30 15:00:00+00',
  isViewed: false,
  viewedAt: null,
};

beforeEach(() => {
  vi.resetAllMocks();
});

it('既読の記録を作り、記録した後の状態を返す', async () => {
  vi.mocked(selectAnnouncementRow)
    .mockResolvedValueOnce(row)
    .mockResolvedValueOnce({
      ...row,
      isViewed: true,
      viewedAt: '2026-05-01 00:00:00+00',
    });

  expect(await markAnnouncementAsRead(params)).toEqual({
    isViewed: true,
    viewedAt: '2026-05-01T09:00:00+09:00',
  });
  expect(insertUserNotificationRow).toHaveBeenCalledExactlyOnceWith(params);
});

it('お知らせが見つからない場合、記録を作らずNOT_FOUNDを投げる', async () => {
  vi.mocked(selectAnnouncementRow).mockResolvedValue(undefined);

  await expect(markAnnouncementAsRead(params)).rejects.toMatchObject({
    apiError: { code: 'NOT_FOUND' },
  });
  expect(insertUserNotificationRow).not.toHaveBeenCalled();
});

it('DBクエリが失敗した場合、エラーをそのまま伝播する', async () => {
  vi.mocked(selectAnnouncementRow).mockResolvedValue(row);
  vi.mocked(insertUserNotificationRow).mockRejectedValue(
    new Error('DB接続エラー'),
  );

  await expect(markAnnouncementAsRead(params)).rejects.toThrow('DB接続エラー');
});
