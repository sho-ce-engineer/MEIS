import { z } from 'zod';

/** 同じIDは2回送れない */
export const inspectionItemIdsSchema = z
  .array(z.string().min(1))
  .min(1)
  .superRefine((ids, ctx) => {
    if (new Set(ids).size === ids.length) return;
    ctx.addIssue({ code: 'custom', params: { reason: 'invalid_value' } });
  });
