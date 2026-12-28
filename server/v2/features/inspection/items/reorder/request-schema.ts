import { z } from 'zod';
import { INSPECTION_TYPES } from '../../lib/inspection-values';
import { inspectionItemIdsSchema } from '../lib/inspection-item-ids-schema';

export const reorderInspectionItemsRequestSchema = z.strictObject({
  equipmentModel: z.string().min(1),
  inspectionType: z.enum(INSPECTION_TYPES),
  /** 表示したい順に並べた、この型番・点検の種類のすべての項目 */
  inspectionItemIds: inspectionItemIdsSchema,
});
