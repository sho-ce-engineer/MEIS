import { expect, it, vi } from 'vitest';
import { selectAnnouncementRow } from '../drizzle-shared-repository';
import { getAnnouncement } from './usecase';

vi.mock('../drizzle-shared-repository');

const params = { userId: 'user-1', announcementId: 1 };

it('公開日は日本時間の日付、既読の日時は時差の付いた日時で返す', async () => {
  const row = {
    announcementId: 1,
    title: '題',
    message: '本文',
    importanceLevel: 'normal',
    createdAt: '2026-04-30 15:00:00+00',
    isViewed: true,
    viewedAt: '2026-05-01 00:00:00+00',
  };
  vi.mocked(selectAnnouncementRow).mockResolvedValue(row);

  expect(await getAnnouncement(params)).toEqual({
    ...row,
    createdAt: '2026-05-01',
    viewedAt: '2026-05-01T09:00:00+09:00',
  });
});

it('お知らせが見つからない場合、NOT_FOUNDを投げる', async () => {
  vi.mocked(selectAnnouncementRow).mockResolvedValue(undefined);

  await expect(getAnnouncement(params)).rejects.toMatchObject({
    apiError: { code: 'NOT_FOUND' },
  });
});
