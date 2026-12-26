import { z } from 'zod';

export const listUsersRequestSchema = z.strictObject({
  page: z.coerce.number().int().min(1).default(1),
  // 画面の「All」が999999を送る
  itemsPerPage: z.coerce.number().int().min(1).max(999999).default(10),
  sortBy: z.enum(['userName', 'userRole']).default('userName'),
  sortOrder: z.enum(['asc', 'desc']).default('asc'),
});
