import { z } from 'zod';

export const updateUserRoleRequestSchema = z.strictObject({
  userRole: z.enum(['admin', 'general']),
});
