import { Hono } from 'hono';
import { HTTPException } from 'hono/http-exception';
import type { Variables } from '~/server/v2/auth/middleware';
import { zValidator } from '~/server/v2/lib/z-validator';
import { countUnreadAnnouncements } from './count-unread/usecase';
import { listAnnouncementsRequestSchema } from './list-announcements/request-schema';
import { listAnnouncements } from './list-announcements/usecase';
import { markAnnouncementAsReadRequestSchema } from './mark-read/request-schema';
import { markAnnouncementAsRead } from './mark-read/usecase';

const app = new Hono<{ Variables: Variables }>();

app
  .post(
    '/announcements',
    zValidator('json', listAnnouncementsRequestSchema),
    async (c) => {
      const userId = c.get('userId');
      const { page, itemsPerPage, sortRow, sortOrder } = c.req.valid('json');

      try {
        const result = await listAnnouncements({
          page,
          itemsPerPage,
          sortRow,
          sortOrder,
          userId,
        });
        return c.json(result);
      } catch (error) {
        console.error('[list-announcements]Error fetching data:', error);
        throw new HTTPException(500, {
          message: 'データの取得に失敗しました。',
        });
      }
    },
  )
  .get('/unread-count', async (c) => {
    const userId = c.get('userId');

    try {
      const unreadCount = await countUnreadAnnouncements({ userId });
      return c.json({ unreadCount });
    } catch (error) {
      console.error('[count-unread]Error fetching unread count:', error);
      throw new HTTPException(500, {
        message: '通知の読み込みに失敗しました。',
      });
    }
  })
  .patch(
    '/already-read',
    zValidator('json', markAnnouncementAsReadRequestSchema),
    async (c) => {
      const userId = c.get('userId');
      const { isViewed, notificationId } = c.req.valid('json');

      try {
        await markAnnouncementAsRead({
          userId,
          announcementId: notificationId,
          isViewed,
        });
        return c.json({ success: true });
      } catch (error) {
        console.error(
          '[mark-read]Error updating or inserting notification:',
          error,
        );
        throw new HTTPException(500, {
          message: '通知の更新中にエラーが発生しました。',
        });
      }
    },
  );

export default app;
