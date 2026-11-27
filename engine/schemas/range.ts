import { z } from 'zod'

export const RangeSchema = z
  .object({
    min: z.number(),
    max: z.number(),
  })
  .refine((range) => range.min <= range.max, { error: 'min must be <= max' })

export type Range = z.infer<typeof RangeSchema>
