import { Hono } from 'hono';
import type { Variables } from '~/server/v2/auth/middleware';
import { zValidator } from '~/server/v2/lib/z-validator';
import { countUnreadAnnouncements } from './count-unread/usecase';
import { getAnnouncement } from './get/usecase';
import { announcementIdParamSchema } from './lib/announcement-id-param-schema';
import { listAnnouncementsRequestSchema } from './list-announcements/request-schema';
import { listAnnouncements } from './list-announcements/usecase';
import { markAnnouncementAsRead } from './mark-read/usecase';

const app = new Hono<{ Variables: Variables }>();

app
  .get(
    '/announcements',
    zValidator('query', listAnnouncementsRequestSchema),
    async (c) => {
      const userId = c.get('userId');
      const query = c.req.valid('query');

      return c.json(await listAnnouncements({ ...query, userId }));
    },
  )
  // :announcementId より先に書く
  .get('/announcements/unread-count', async (c) => {
    const userId = c.get('userId');

    return c.json({ count: await countUnreadAnnouncements({ userId }) });
  })
  .get(
    '/announcements/:announcementId',
    zValidator('param', announcementIdParamSchema),
    async (c) => {
      const userId = c.get('userId');
      const { announcementId } = c.req.valid('param');

      return c.json(await getAnnouncement({ userId, announcementId }));
    },
  )
  .put(
    '/announcements/:announcementId/read-status',
    zValidator('param', announcementIdParamSchema),
    async (c) => {
      const userId = c.get('userId');
      const { announcementId } = c.req.valid('param');

      return c.json(await markAnnouncementAsRead({ userId, announcementId }));
    },
  );

export default app;
