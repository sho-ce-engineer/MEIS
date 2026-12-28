import { z } from 'zod';
import { INSPECTION_TYPES } from '../../lib/inspection-values';
import { inspectionItemFieldsSchema } from '../lib/inspection-item-fields-schema';

export const addInspectionItemRequestSchema = inspectionItemFieldsSchema.extend(
  {
    equipmentType: z.string().min(1).max(100),
    equipmentModel: z.string().min(1).max(100),
    inspectionType: z.enum(INSPECTION_TYPES),
  },
);

export type AddInspectionItemRequest = z.infer<
  typeof addInspectionItemRequestSchema
>;
