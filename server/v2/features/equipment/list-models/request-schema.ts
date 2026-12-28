import { z } from 'zod';
import { listCandidatesRequestSchema } from '../lib/list-candidates-request-schema';

export const listEquipmentModelsRequestSchema =
  listCandidatesRequestSchema.extend({
    equipmentType: z.string().min(1),
  });
