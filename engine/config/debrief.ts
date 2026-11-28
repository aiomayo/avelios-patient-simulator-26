import type { Rating, Verdict } from '../schemas/debrief'

export const DEBRIEF_DEFAULTS = {
  model: 'claude-opus-5-5',
  maxEntries: 400,
  maxDurationMs: 4 * 60 * 60 * 1000,
  minStudentWords: 12,
} as const

export const VERDICT_POINTS: Record<Verdict, number> = {
  covered: 1,
  partial: 0.5,
  missed: 0,
}

export const RATING_LABELS: Record<Rating, string> = {
  developing: 'Developing',
  competent: 'Competent',
  strong: 'Strong',
}
