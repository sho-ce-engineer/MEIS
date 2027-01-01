import { z } from 'zod';

/** 前後の空白を除き、空なら null にそろえる */
const optionalTextSchema = (maxLength: number) =>
  z
    .string()
    .trim()
    .max(maxLength)
    .nullish()
    .transform((value) => value || null);

export const addIssueRequestSchema = z
  .strictObject({
    equipmentId: optionalTextSchema(50),
    equipmentSerialNumber: optionalTextSchema(100),
    respondedAt: z.iso.datetime({ offset: true }),
    location: z.string().min(1).max(255),
    description: z.string().min(1),
  })
  .superRefine(({ equipmentId, equipmentSerialNumber }, ctx) => {
    if (equipmentId || equipmentSerialNumber) return;
    for (const field of ['equipmentId', 'equipmentSerialNumber']) {
      ctx.addIssue({
        code: 'custom',
        path: [field],
        params: { reason: 'required' },
      });
    }
  });
