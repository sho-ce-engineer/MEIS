import { z } from 'zod';

export const listEquipmentRequestSchema = z.object({
  page: z.number().optional(),
  itemsPerPage: z.number().optional(),
  sortRow: z.string().optional(),
  sortOrder: z.string().optional(),
  search: z.string().optional(),
  filterCriteria: z
    .object({ equipmentIsActive: z.boolean().nullable().optional() })
    .catchall(z.string().nullable())
    .optional(),
});
