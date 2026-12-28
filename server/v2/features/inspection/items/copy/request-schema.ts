import { z } from 'zod';
import { INSPECTION_TYPES } from '../../lib/inspection-values';
import { inspectionItemIdsSchema } from '../lib/inspection-item-ids-schema';

export const copyInspectionItemsRequestSchema = z.strictObject({
  inspectionItemIds: inspectionItemIdsSchema,
  targetEquipmentType: z.string().min(1).max(100),
  targetEquipmentModel: z.string().min(1).max(100),
  targetInspectionType: z.enum(INSPECTION_TYPES),
});
