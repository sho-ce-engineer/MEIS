import { z } from 'zod';

export const getEquipmentRequestSchema = z.object({
  equipmentId: z.string().min(1),
});
