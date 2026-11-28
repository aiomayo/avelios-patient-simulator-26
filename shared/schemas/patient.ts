import { z } from 'zod'

const ScoreSchema = z.coerce.number().min(-1).max(1)

export const AVATAR_MODEL_FILE_NAME = /^[\w-]+(?:\.[\w-]+)*\.glb$/

export const PatientFactSeedSchema = z.object({
  content: z.string().trim().min(1),
  transparency: ScoreSchema,
  importance: z.coerce.number().int().min(0).max(1),
})

const PatientFactListSchema = z
  .union([z.array(PatientFactSeedSchema), PatientFactSeedSchema])
  .transform((value) => (Array.isArray(value) ? value : [value]))

export const PatientSeedSchema = z.object({
  id: z.string().trim().min(1),
  first_name: z.string().trim().min(1),
  last_name: z.string().trim().min(1),
  age: z.coerce.number().int().positive(),
  sex: z.enum(['female', 'male']),
  avatar_model: z.string().regex(AVATAR_MODEL_FILE_NAME),
  chattiness: ScoreSchema,
  friendliness: ScoreSchema,
  pain: ScoreSchema,
  exaggeration: ScoreSchema,
  'pre-existing_conditions': PatientFactListSchema,
  medication: PatientFactListSchema,
  illness: z.string().trim().min(1),
  information: z.array(PatientFactSeedSchema),
})

export const PatientSeedFileSchema = z.object({
  patients: z.array(PatientSeedSchema),
})

export type PatientFactSeed = z.infer<typeof PatientFactSeedSchema>
export type PatientSeed = z.infer<typeof PatientSeedSchema>
