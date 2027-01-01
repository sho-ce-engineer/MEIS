import { z } from 'zod';

export const listAnnouncementsRequestSchema = z.strictObject({
  page: z.coerce.number().int().min(1).default(1),
  itemsPerPage: z.coerce.number().int().min(1).max(999999).default(10),
  sortBy: z
    .enum(['createdAt', 'importanceLevel', 'title'])
    .default('createdAt'),
  sortOrder: z.enum(['asc', 'desc']).default('desc'),
});
