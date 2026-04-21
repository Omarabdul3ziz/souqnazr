import { z } from 'zod';
import { FRAME_MATERIALS, FRAME_SHAPES, GENDERS } from '../../../../domain/catalog';

export const createProductSchema = z.object({
  sellerId: z.string().uuid(),
  name: z.object({
    ar: z.string().min(2),
    en: z.string().min(2).optional(),
  }),
  description: z.object({
    ar: z.string().min(2),
    en: z.string().min(2).optional(),
  }),
  frame: z.object({
    brand: z.string().min(2),
    shape: z.enum(FRAME_SHAPES),
    material: z.enum(FRAME_MATERIALS),
    color: z.string().min(2),
    gender: z.enum(GENDERS),
  }),
  priceMinor: z.number().int().nonnegative(),
  stock: z.number().int().nonnegative(),
});

export type CreateProductBody = z.infer<typeof createProductSchema>;
