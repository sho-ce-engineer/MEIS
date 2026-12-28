import { z } from 'zod';

export const updateProfileRequestSchema = z
  .strictObject({
    userName: z.string().min(1).max(100).optional(),
    userEmail: z.email().max(255).optional(),
    // bcryptは先頭の72バイトしか使わないため、半角だけ・72文字までにする
    password: z
      .string()
      .min(8)
      .max(72)
      .regex(/^[!-~]*$/)
      .optional(),
    currentPassword: z.string().min(1),
  })
  .refine(
    ({ userName, userEmail, password }) =>
      userName !== undefined ||
      userEmail !== undefined ||
      password !== undefined,
  );
