import type { Rating } from '../schemas/debrief'
import type { DiagnosisPart, DiagnosisTone, PrimaryVerdict } from '../schemas/diagnosis'

export const DIAGNOSIS_REPORT_VERSION = 3

export const DIAGNOSIS_FEEDBACK_LIMITS = {
  nextSteps: 3,
} as const

export const DIAGNOSIS_SCORE_BANDS: { tone: DiagnosisTone; from: number }[] = [
  { tone: 'good', from: 70 },
  { tone: 'middle', from: 40 },
  { tone: 'poor', from: 0 },
]

export const DIAGNOSIS_LIMITS = {
  diagnosis: 500,
  differential: 200,
  differentials: 8,
  medication: 100,
  reasoning: 3000,
} as const

export const DIAGNOSIS_WEIGHTS: Record<DiagnosisPart, number> = {
  primary: 50,
  differentials: 20,
  treatment: 15,
  reasoning: 15,
}

export const DIAGNOSIS_PART_LABELS: Record<DiagnosisPart, string> = {
  primary: 'Diagnosis',
  differentials: 'Differentials',
  treatment: 'Treatment',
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

export const PRIMARY_VERDICT_TONES: Record<PrimaryVerdict, DiagnosisTone> = {
  correct: 'good',
  close: 'middle',
  incorrect: 'poor',
}

export const REASONING_TONES: Record<Rating, DiagnosisTone> = {
  strong: 'good',
  competent: 'middle',
  developing: 'poor',
}

export const REASONING_POINTS: Record<Rating, number> = {
  developing: 0,
  competent: 0.5,
  strong: 1,
}
