import { z } from 'zod'
import { InstrumentIdSchema } from './instrument'
import { AvatarSchema } from './avatar'
import { UNIT_RANGE } from '../config/defaults'
import { MEDICATION_LIMITS } from '../config/medications'
import { CaseMedicationSchema } from './medication'

export const CHECKLIST_CATEGORIES = [
  'rapport',
  'complaint',
  'red-flags',
  'background',
  'perspective',
] as const

export const PATIENT_SEXES = ['female', 'male'] as const

export const CASE_DIFFICULTIES = ['foundation', 'intermediate', 'advanced'] as const

export const ChecklistCategorySchema = z.enum(CHECKLIST_CATEGORIES)

export const ChecklistItemSchema = z.object({
  id: z.string().min(1),
  category: ChecklistCategorySchema,
  label: z.string().min(1),
  showInInterview: z.boolean().optional(),
})

export const TransparencySchema = z.number().min(UNIT_RANGE.min).max(UNIT_RANGE.max)

export const PatientFactSchema = z.object({
  text: z.string().min(1),
  transparency: TransparencySchema,
})

export const VitalSchema = z.object({
  instrument: InstrumentIdSchema,
  label: z.string().min(1),
  value: z.string().min(1),
  unit: z.string(),
  indicated: z.boolean(),
  rationale: z.string().min(1),
})

export const VoiceSampleFileSchema = z.string().regex(/^[\w-]+\.wav$/)

export const VoiceSampleUploadSchema = z.object({ voiceSample: VoiceSampleFileSchema })

export const CaseSummarySchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  age: z.number().int().positive(),
  sex: z.enum(PATIENT_SEXES),
  occupation: z.string().min(1),
  setting: z.string().min(1),
  difficulty: z.enum(CASE_DIFFICULTIES),
  minutes: z.number().int().positive(),
  avatar: AvatarSchema,
})

export const PatientCaseSchema = CaseSummarySchema.extend({
  complaint: z.string().min(1),
  quote: z.string().min(1),
  triageNote: z.string().min(1),
  vitals: z.array(VitalSchema),
  greeting: z.string().min(1),
  manner: z.string().min(1),
  facts: z.array(PatientFactSchema).min(1),
  concern: z.string().min(1),
  diagnosis: z.string().min(1),
  differentials: z.array(z.string().min(1)),
  teachingPoint: z.string().min(1),
  medications: z.array(CaseMedicationSchema).max(MEDICATION_LIMITS.perCase).default([]),
  voice: z.string().min(1),
  voiceSample: VoiceSampleFileSchema.optional(),
  vocabulary: z.array(z.string().min(1)).optional(),
  checklist: z.array(ChecklistItemSchema).min(1),
})

export const CaseAdmissionSchema = PatientCaseSchema.pick({
  complaint: true,
  triageNote: true,
}).extend({
  background: z.array(z.string().min(1)),
})

export type ChecklistCategory = z.infer<typeof ChecklistCategorySchema>
export type ChecklistItem = z.infer<typeof ChecklistItemSchema>
export type PatientFact = z.infer<typeof PatientFactSchema>
export type Vital = z.infer<typeof VitalSchema>
export type CaseSummary = z.infer<typeof CaseSummarySchema>
export type CaseAdmission = z.infer<typeof CaseAdmissionSchema>
export type PatientCase = z.infer<typeof PatientCaseSchema>
export type VoiceSampleUpload = z.infer<typeof VoiceSampleUploadSchema>
