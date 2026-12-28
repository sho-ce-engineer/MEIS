import { z } from 'zod';

export const listIssuesRequestSchema = z.strictObject({
  page: z.coerce.number().int().min(1).default(1),
  // 画面の「All」が999999を送る
  itemsPerPage: z.coerce.number().int().min(1).max(999999).default(10),
  sortBy: z
    .enum([
      'respondedAt',
      'reporterName',
      'equipmentId',
      'equipmentSerialNumber',
      'location',
    ])
    .default('respondedAt'),
  sortOrder: z.enum(['asc', 'desc']).default('desc'),
  respondedDate: z.iso.date().optional(),
  equipmentId: z.string().optional(),
  equipmentSerialNumber: z.string().optional(),
  location: z.string().optional(),
});
