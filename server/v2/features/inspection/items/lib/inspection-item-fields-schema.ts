import { z } from 'zod';
import {
  INSPECTION_COMPONENT_TYPES,
  INSPECTION_ITEM_CATEGORIES,
} from '../../lib/inspection-values';

const toNullIfEmpty = (value: string | null) => value || null;

/** 追加と更新で受け取る、編集できる項目 */
export const inspectionItemFieldsSchema = z.strictObject({
  inspectionItemCategory: z.enum(INSPECTION_ITEM_CATEGORIES),
  inspectionItem: z.string().min(1).max(255),
  inspectionItemDescription: z
    .string()
    .nullable()
    .transform(toNullIfEmpty)
    .optional(),
  inspectionComponentType: z.enum(INSPECTION_COMPONENT_TYPES),
  suffix: z.string().max(255).nullable().transform(toNullIfEmpty).optional(),
  min: z.number().nullable().optional(),
  max: z.number().nullable().optional(),
  lowerLimit: z.number().nullable().optional(),
  upperLimit: z.number().nullable().optional(),
});
