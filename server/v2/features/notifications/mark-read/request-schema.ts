import { z } from 'zod';

export const markAnnouncementAsReadRequestSchema = z.object({
  isViewed: z.boolean(),
  notificationId: z.number().int().positive(),
});
