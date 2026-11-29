import { z } from 'zod'
import { EDITABLE_FIELDS, PATIENT_VOICE_IDS, PERSONA_GENERATION } from '../config/personaDraft'
import { AvatarMoodSchema, AvatarRigSchema } from './avatar'
import {
  CASE_DIFFICULTIES,
  ChecklistCategorySchema,
  PATIENT_SEXES,
  type PatientCase,
  TransparencySchema,
} from './case'
import { INSTRUMENT_IDS, InstrumentIdSchema } from './instrument'
import { MEDICATION_LIMITS } from '../config/medications'
import { MedicationIdSchema, MedicationRoleSchema } from './medication'

export const EditableFieldSchema = z.enum(EDITABLE_FIELDS)

export const GeneratedVitalSchema = z.object({
  value: z
    .string()
    .describe(
      'The reading as the monitor shows it, digits only, for example "98", "162/96" or "36.7"',
    ),
  indicated: z
    .boolean()
    .describe('True when a good student should take this reading for this complaint'),
  rationale: z
    .string()
    .describe('One sentence on why this reading matters for this patient, or why it does not'),
})

export const GeneratedFactSchema = z.object({
  text: z.string().describe('One fact, written to the patient as "you"'),
  transparency: z
    .number()
    .describe(
      'From 0 to 1: 1 when the patient brings it up unprompted, 0 when they avoid it even when asked directly, and in between when they share it only when asked',
    ),
})

export const GeneratedPersonaSchema = z.object({
  name: z.string().describe('First and last name'),
  age: z.number().describe('Age in whole years'),
  sex: z.enum(PATIENT_SEXES),
  occupation: z.string().describe('Current or former job, for example "Retired seamstress"'),
  setting: z
    .string()
    .describe('Where the interview takes place, for example "Emergency department"'),
  difficulty: z.enum(CASE_DIFFICULTIES),
  minutes: z.number().describe('Time limit for the interview in whole minutes, usually 5 to 10'),
  mood: AvatarMoodSchema.describe('The face the 3D patient shows at the start'),
  complaint: z.string().describe('Presenting complaint in two to four words'),
  quote: z.string().describe('How the patient puts the complaint, in their own words'),
  triageNote: z
    .string()
    .describe('What the triage nurse wrote: one or two short sentences the student reads first'),
  vitals: z.object({
    pulse: GeneratedVitalSchema,
    bp: GeneratedVitalSchema,
    spo2: GeneratedVitalSchema,
    temp: GeneratedVitalSchema,
  }),
  greeting: z.string().describe('The first words the patient says to the student'),
  manner: z
    .string()
    .describe(
      'How the patient speaks and behaves, written to the patient as "you": how talkative and friendly, how much pain shows, whether they play symptoms down or up, and what they bring up unprompted',
    ),
  facts: z
    .array(GeneratedFactSchema)
    .describe(
      'What the patient knows about their illness and life, one fact per line, written to the patient as "you". A fact the patient holds back says when it comes out.',
    ),
  concern: z
    .string()
    .describe('What the patient is afraid of or hopes for, written to the patient as "you"'),
  diagnosis: z.string().describe('The underlying diagnosis. The patient never says it.'),
  differentials: z
    .array(z.string())
    .describe('Two to four diagnoses a student should also consider'),
  teachingPoint: z
    .string()
    .describe('One or two sentences on what the student should learn from this case'),
  medications: z
    .array(
      z.object({
        id: MedicationIdSchema,
        role: MedicationRoleSchema.describe(
          'indicated for a first-line medicine for this patient, avoid for one that would harm them',
        ),
        rationale: z
          .string()
          .describe('One sentence on why this medicine helps or harms this patient'),
      }),
    )
    .describe(
      'Two to four first-line medicines from the catalogue that treat this patient, and up to two that a student might reach for but should avoid. Leave it empty when no medicine is part of the treatment.',
    ),
  voice: z
    .enum(PATIENT_VOICE_IDS)
    .describe('Text to speech voice. af_ and bf_ are female, am_ and bm_ are male, b is British.'),
  vocabulary: z
    .array(z.string())
    .describe('Medical words and drug names that speech recognition should expect in this case'),
  checklist: z
    .array(
      z.object({
        category: ChecklistCategorySchema,
        label: z.string().describe('What the student should ask or do, as a short phrase'),
      }),
    )
    .describe('Eight to twelve items the student is marked on, across all five categories'),
})

export const PersonaEditSchema = z.object({
  changed: z.array(EditableFieldSchema).describe('Every field you changed, and no others'),
  persona: GeneratedPersonaSchema,
  note: z.string().describe('One short sentence for the author on what you changed'),
})

export const PersonaPlanSchema = z.object({
  briefs: z
    .array(z.string())
    .describe('One brief per new patient, in the order they should appear'),
})

const DraftText = z.string().max(8000)
const DraftList = z.array(DraftText).max(100)
const DraftFactList = z
  .array(z.object({ text: DraftText, transparency: TransparencySchema }))
  .max(100)

export const PersonaDraftSchema = z.object({
  id: z.string().max(200),
  name: DraftText,
  age: z.number().nullable(),
  sex: z.enum(PATIENT_SEXES),
  occupation: DraftText,
  setting: DraftText,
  difficulty: z.enum(CASE_DIFFICULTIES),
  minutes: z.number().nullable(),
  avatar: z.object({ model: z.string().max(200), rig: AvatarRigSchema, mood: AvatarMoodSchema }),
  complaint: DraftText,
  quote: DraftText,
  triageNote: DraftText,
  vitals: z
    .array(
      z.object({
        instrument: InstrumentIdSchema,
        label: DraftText,
        value: DraftText,
        unit: DraftText,
        indicated: z.boolean(),
        rationale: DraftText,
      }),
    )
    .max(INSTRUMENT_IDS.length),
  greeting: DraftText,
  manner: DraftText,
  facts: DraftFactList,
  concern: DraftText,
  diagnosis: DraftText,
  differentials: DraftList,
  teachingPoint: DraftText,
  medications: z
    .array(z.object({ id: MedicationIdSchema, role: MedicationRoleSchema, rationale: DraftText }))
    .max(MEDICATION_LIMITS.perCase)
    .default([]),
  voice: DraftText,
  vocabulary: DraftList.optional(),
  checklist: z
    .array(z.object({ id: DraftText, category: ChecklistCategorySchema, label: DraftText }))
    .max(100),
})

export const PersonaInstructionSchema = z
  .string()
  .trim()
  .min(1)
  .max(PERSONA_GENERATION.maxInstructionLength)

export const PersonaEditRequestSchema = z.object({
  instruction: PersonaInstructionSchema,
  draft: PersonaDraftSchema,
})

export const PersonaCreateRequestSchema = z.object({
  instruction: PersonaInstructionSchema,
})

export type EditableField = z.infer<typeof EditableFieldSchema>
export type GeneratedVital = z.infer<typeof GeneratedVitalSchema>
export type GeneratedPersona = z.infer<typeof GeneratedPersonaSchema>
export type PersonaEdit = z.infer<typeof PersonaEditSchema>
export type PersonaPlan = z.infer<typeof PersonaPlanSchema>
export type PersonaDraft = z.infer<typeof PersonaDraftSchema>
export type PersonaEditRequest = z.infer<typeof PersonaEditRequestSchema>
export type PersonaCreateRequest = z.infer<typeof PersonaCreateRequestSchema>

export interface GeneratedPersonas {
  personas: PatientCase[]
  failed: number
}
