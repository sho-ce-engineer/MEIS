import { z } from 'zod';

export const listInspectionTypesRequestSchema = z.strictObject({
  equipmentModel: z.string().min(1),
});
