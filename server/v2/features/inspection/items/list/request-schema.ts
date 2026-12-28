import { z } from 'zod';
import { INSPECTION_TYPES } from '../../lib/inspection-values';

export const listInspectionItemsRequestSchema = z.strictObject({
  equipmentModel: z.string().min(1),
  inspectionType: z.enum(INSPECTION_TYPES),
});
