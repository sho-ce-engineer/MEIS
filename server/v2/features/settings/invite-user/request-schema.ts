import { z } from 'zod';

export const inviteUserRequestSchema = z.strictObject({
  email: z.string().min(1),
  userRole: z.enum(['admin', 'general'], {
    message: '入力された権限名に誤りがあります。',
  }),
});
