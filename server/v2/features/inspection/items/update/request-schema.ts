import type { z } from 'zod';
import { inspectionItemFieldsSchema } from '../lib/inspection-item-fields-schema';

/** 種別・型番・点検の種類と、並び順の番号は受け取らない */
export const updateInspectionItemRequestSchema = inspectionItemFieldsSchema
  .partial()
  .refine((fields) => Object.keys(fields).length > 0);

export type UpdateInspectionItemRequest = z.infer<
  typeof updateInspectionItemRequestSchema
>;
