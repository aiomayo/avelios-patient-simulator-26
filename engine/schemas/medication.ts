import { z } from 'zod'
import { MEDICATION_IDS } from '../config/medications'

export const MEDICATION_FORMS = [
  'tablet',
  'capsule',
  'injection',
  'infusion',
  'inhaler',
  'spray',
  'powder',
] as const

export const MEDICATION_ROLES = ['indicated', 'avoid'] as const

export const TREATMENT_ROLES = [...MEDICATION_ROLES, 'neutral'] as const

export const MedicationFormSchema = z.enum(MEDICATION_FORMS)
export const MedicationRoleSchema = z.enum(MEDICATION_ROLES)
export const TreatmentRoleSchema = z.enum(TREATMENT_ROLES)
export const MedicationIdSchema = z.enum(MEDICATION_IDS)

export const MedicationImageSchema = z.object({
  file: z.string().min(1),
  author: z.string().min(1),
  license: z.string().min(1),
  source: z.url(),
})

export const MedicationSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  drugClass: z.string().min(1),
  form: MedicationFormSchema,
  image: MedicationImageSchema.nullable(),
})

export const CaseMedicationSchema = z.object({
  id: MedicationIdSchema,
  role: MedicationRoleSchema,
  rationale: z.string().min(1),
})

export const TreatmentResultSchema = z.object({
  id: z.string(),
  name: z.string(),
  form: MedicationFormSchema,
  image: z.string().nullable(),
  role: TreatmentRoleSchema,
  picked: z.boolean(),
  rationale: z.string(),
})

export type MedicationForm = z.infer<typeof MedicationFormSchema>
export type MedicationId = z.infer<typeof MedicationIdSchema>
export type MedicationRole = z.infer<typeof MedicationRoleSchema>
export type TreatmentRole = z.infer<typeof TreatmentRoleSchema>
export type MedicationImage = z.infer<typeof MedicationImageSchema>
export type Medication = z.infer<typeof MedicationSchema>
export type CaseMedication = z.infer<typeof CaseMedicationSchema>
export type TreatmentResult = z.infer<typeof TreatmentResultSchema>
