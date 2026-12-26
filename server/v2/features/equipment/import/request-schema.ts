import { z } from 'zod';
import { equipmentFieldsSchema } from '../lib/equipment-fields-schema';

export const importEquipmentRequestSchema = z.object({
  ledgerData: z.array(equipmentFieldsSchema),
});
