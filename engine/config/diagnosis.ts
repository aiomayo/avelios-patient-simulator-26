import type { Rating } from '../schemas/debrief'
import type { DiagnosisPart, PrimaryVerdict } from '../schemas/diagnosis'

export const DIAGNOSIS_LIMITS = {
  diagnosis: 500,
  differential: 200,
  differentials: 8,
  reasoning: 3000,
} as const

export const DIAGNOSIS_WEIGHTS: Record<DiagnosisPart, number> = {
  primary: 60,
  differentials: 25,
  reasoning: 15,
}

export const DIAGNOSIS_PART_LABELS: Record<DiagnosisPart, string> = {
  primary: 'Diagnosis',
  differentials: 'Differentials',
  reasoning: 'Reasoning',
}

export const PRIMARY_POINTS: Record<PrimaryVerdict, number> = {
  correct: 1,
  close: 0.5,
  incorrect: 0,
}

export const PRIMARY_VERDICT_LABELS: Record<PrimaryVerdict, string> = {
  correct: 'Correct',
  close: 'Close',
  incorrect: 'Incorrect',
}

export const REASONING_POINTS: Record<Rating, number> = {
  developing: 0,
  competent: 0.5,
  strong: 1,
}
