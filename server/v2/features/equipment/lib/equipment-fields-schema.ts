import { z } from 'zod';
import { normalizeAcquisitionDate } from './normalize-acquisition-date';

const optionalTextSchema = z.string().nullable().optional();

const acquisitionDateSchema = optionalTextSchema.transform((value, ctx) => {
  if (value === undefined || value === null) return value;

  const normalized = normalizeAcquisitionDate(value);
  if (normalized === undefined) {
    ctx.addIssue({
      code: 'custom',
      params: { reason: 'invalid_format' },
    });
    return z.NEVER;
  }
  return normalized;
});

export const equipmentFieldsSchema = z.object({
  equipmentId: z.string().min(1),
  equipmentName: z.string().min(1),
  equipmentModel: optionalTextSchema,
  equipmentManufacturer: optionalTextSchema,
  equipmentSerialNumber: optionalTextSchema,
  equipmentType: optionalTextSchema,
  acquisitionDate: acquisitionDateSchema,
  equipmentIsActive: z.boolean().optional(),
  equipmentNotes: optionalTextSchema,
  equipmentMaintenanceContract: optionalTextSchema,
  equipmentStorageLocation: optionalTextSchema,
});

export type EquipmentFields = z.infer<typeof equipmentFieldsSchema>;
