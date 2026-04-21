import { z } from 'zod';

export const registerSchema = z.object({
  email: z.string().email(),
  password: z.string().min(10).max(200),
});
export type RegisterBody = z.infer<typeof registerSchema>;

export const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1).max(200),
});
export type LoginBody = z.infer<typeof loginSchema>;

export const startSocialSchema = z.object({
  returnUrl: z.string().min(1).max(2000).default('/'),
});
export type StartSocialBody = z.infer<typeof startSocialSchema>;
