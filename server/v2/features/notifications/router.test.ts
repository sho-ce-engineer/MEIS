import { Hono } from 'hono';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Variables } from '~/server/v2/auth/middleware';
import { AppError } from '~/server/v2/lib/app-error';
import { errorHandler } from '~/server/v2/lib/error-handler';
import { countUnreadAnnouncements } from './count-unread/usecase';
import { getAnnouncement } from './get/usecase';
import { listAnnouncements } from './list-announcements/usecase';
import { markAnnouncementAsRead } from './mark-read/usecase';
import notificationsRouter from './router';

vi.mock('./count-unread/usecase');
vi.mock('./get/usecase');
vi.mock('./list-announcements/usecase');
vi.mock('./mark-read/usecase');

const app = new Hono<{ Variables: Variables }>()
  .use('*', async (c, next) => {
    c.set('userId', 'user-1');
    await next();
  })
  .route('/notifications', notificationsRouter)
  .onError(errorHandler);

beforeEach(() => {
  vi.resetAllMocks();
  vi.spyOn(console, 'error').mockImplementation(() => {});
});

describe('GET /announcements', () => {
  it('条件を省くと、1ページ目・10件・新しい順で取得する', async () => {
    vi.mocked(listAnnouncements).mockResolvedValue({ items: [], total: 0 });

    const res = await app.request('/notifications/announcements');

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ items: [], total: 0 });
    expect(listAnnouncements).toHaveBeenCalledExactlyOnceWith({
      page: 1,
      itemsPerPage: 10,
      sortBy: 'createdAt',
      sortOrder: 'desc',
      userId: 'user-1',
    });
  });

  it('クエリ文字列の条件を、数に直して渡す（一覧の「All」を含む）', async () => {
    vi.mocked(listAnnouncements).mockResolvedValue({ items: [], total: 0 });

    const res = await app.request(
      '/notifications/announcements?page=2&itemsPerPage=999999&sortBy=title&sortOrder=asc',
    );

    expect(res.status).toBe(200);
    expect(listAnnouncements).toHaveBeenCalledExactlyOnceWith({
      page: 2,
      itemsPerPage: 999999,
      sortBy: 'title',
      sortOrder: 'asc',
      userId: 'user-1',
    });
  });

  it('不正なsortByの場合、400になる（zValidatorの配線確認）', async () => {
    const res = await app.request('/notifications/announcements?sortBy=id');

    expect(res.status).toBe(400);
    expect(listAnnouncements).not.toHaveBeenCalled();
  });
});

describe('GET /announcements/unread-count', () => {
  it('件数を{ count }で返す（1件の取得と取り違えない）', async () => {
    vi.mocked(countUnreadAnnouncements).mockResolvedValue(3);

    const res = await app.request('/notifications/announcements/unread-count');

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ count: 3 });
    expect(countUnreadAnnouncements).toHaveBeenCalledWith({ userId: 'user-1' });
    expect(getAnnouncement).not.toHaveBeenCalled();
  });
});

describe.each([
  ['GET', '', getAnnouncement],
  ['PUT', '/read-status', markAnnouncementAsRead],
])('%s /announcements/:announcementId%s', (method, suffix, usecase) => {
  const send = (id: string) =>
    app.request(`/notifications/announcements/${id}${suffix}`, { method });

  it('URLのIDを数に直して渡し、結果を200で返す', async () => {
    const result = { isViewed: true, viewedAt: '2026-05-01T09:00:00+09:00' };
    vi.mocked(usecase as typeof markAnnouncementAsRead).mockResolvedValue(
      result,
    );

    const res = await send('12');

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual(result);
    expect(usecase).toHaveBeenCalledExactlyOnceWith({
      userId: 'user-1',
      announcementId: 12,
    });
  });

  it('IDが数でない場合、400になる（zValidatorの配線確認）', async () => {
    const res = await send('abc');

    expect(res.status).toBe(400);
    expect(usecase).not.toHaveBeenCalled();
  });

  it('お知らせが見つからない場合、404とNOT_FOUNDを返す', async () => {
    vi.mocked(usecase).mockRejectedValue(new AppError({ code: 'NOT_FOUND' }));

    const res = await send('12');

    expect(res.status).toBe(404);
    expect(await res.json()).toEqual({ code: 'NOT_FOUND' });
  });
});

describe('予期しないエラー', () => {
  it.each([
    ['GET', '', listAnnouncements],
    ['GET', '/unread-count', countUnreadAnnouncements],
    ['GET', '/1', getAnnouncement],
    ['PUT', '/1/read-status', markAnnouncementAsRead],
  ])('%s /announcements%s は500とINTERNALを返す', async (method, path, usecase) => {
    vi.mocked(usecase).mockRejectedValue(new Error('DB接続エラー'));

    const res = await app.request(`/notifications/announcements${path}`, {
      method,
    });

    expect(res.status).toBe(500);
    expect(await res.json()).toEqual({ code: 'INTERNAL' });
  });
});
