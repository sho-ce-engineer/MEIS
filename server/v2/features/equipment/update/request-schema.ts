import { z } from 'zod';
import { equipmentFieldsSchema } from '../lib/equipment-fields-schema';

export const updateEquipmentRequestSchema = z.object({
  updatedItem: equipmentFieldsSchema,
});
