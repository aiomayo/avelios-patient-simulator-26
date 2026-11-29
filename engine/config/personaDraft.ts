import type { AvatarRig } from '../schemas/avatar'
import type { PatientCase } from '../schemas/case'

export const PATIENT_VOICES = {
  female: ['af_heart', 'af_bella', 'af_nicole', 'af_sarah', 'af_sky', 'bf_emma', 'bf_isabella'],
  male: ['am_adam', 'am_michael', 'am_eric', 'am_liam', 'bm_george', 'bm_lewis'],
} as const

export const PATIENT_VOICE_IDS = [...PATIENT_VOICES.female, ...PATIENT_VOICES.male] as const

export interface StockAvatar {
  model: string
  rig: AvatarRig
}

export const STOCK_AVATARS: Record<PatientCase['sex'], readonly [StockAvatar, ...StockAvatar[]]> = {
  female: [
    { model: 'sara.glb', rig: 'mpfb' },
    { model: 'gertrud.glb', rig: 'mpfb' },
  ],
  male: [
    { model: 'avatarsdk.glb', rig: 'avatarsdk' },
    { model: 'steffan.glb', rig: 'mpfb' },
    { model: 'juergen.glb', rig: 'mpfb' },
  ],
}

export const PERSONA_GENERATION = {
  maxPersonas: 6,
  maxInstructionLength: 2000,
  effort: 'medium',
  planEffort: 'low',
  checklistIdWords: 3,
} as const

export const EDITABLE_FIELDS = [
  'name',
  'age',
  'sex',
  'occupation',
  'setting',
  'difficulty',
  'minutes',
  'mood',
  'complaint',
  'quote',
  'triageNote',
  'vitals',
  'greeting',
  'manner',
  'facts',
  'concern',
  'diagnosis',
  'differentials',
  'teachingPoint',
  'medications',
  'voice',
  'vocabulary',
  'checklist',
] as const
