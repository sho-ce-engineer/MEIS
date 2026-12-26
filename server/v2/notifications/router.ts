import { Hono } from 'hono';
import { HTTPException } from 'hono/http-exception';
import type { Variables } from '~/server/v2/auth/middleware';
import { zValidator } from '~/server/v2/lib/z-validator';
import { listAnnouncementsRequestSchema } from '~/server/v2/notifications/list-announcements/domain';
import { listAnnouncements } from '~/server/v2/notifications/list-announcements/service';
import { markAsReadRequestSchema } from '~/server/v2/notifications/mark-as-read/domain';
import { markAsRead } from '~/server/v2/notifications/mark-as-read/service';
import { getUnreadCount } from './get-unread-count/service';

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
      const unreadCount = await getUnreadCount(userId);
      return c.json({ unreadCount });
    } catch (error) {
      console.error('[get-unread-count]Error fetching unread count:', error);
      throw new HTTPException(500, {
        message: '通知の読み込みに失敗しました。',
      });
    }
  })
  .patch(
    '/already-read',
    zValidator('json', markAsReadRequestSchema),
    async (c) => {
      const userId = c.get('userId');
      const { isViewed, notificationId } = c.req.valid('json');

      try {
        await markAsRead({
          userId,
          announcementId: notificationId,
          isViewed,
        });
        return c.json({ success: true });
      } catch (error) {
        console.error(
          '[mark-as-read]Error updating or inserting notification:',
          error,
        );
        throw new HTTPException(500, {
          message: '通知の更新中にエラーが発生しました。',
        });
      }
    },
  );

export default app;
