import { z } from 'zod'
import { DEBRIEF_DEFAULTS } from '../config/debrief'
import { DIAGNOSIS_LIMITS } from '../config/diagnosis'
import { RatingSchema } from './debrief'
import { InstrumentIdSchema } from './instrument'
import { TranscriptEntrySchema } from './transcript'

export const DIAGNOSIS_PARTS = ['primary', 'differentials', 'reasoning'] as const

export const DiagnosisPartSchema = z.enum(DIAGNOSIS_PARTS)
export const PrimaryVerdictSchema = z.enum(['correct', 'close', 'incorrect'])
export const DiagnosisToneSchema = z.enum(['good', 'middle', 'poor'])

export const DiagnosisAnswerSchema = z.object({
  diagnosis: z.string().trim().min(1).max(DIAGNOSIS_LIMITS.diagnosis),
  differentials: z
    .array(z.string().trim().min(1).max(DIAGNOSIS_LIMITS.differential))
    .max(DIAGNOSIS_LIMITS.differentials),
  reasoning: z.string().trim().max(DIAGNOSIS_LIMITS.reasoning),
})

export const DiagnosisReviewRequestSchema = z.object({
  answer: DiagnosisAnswerSchema,
  transcript: z.array(TranscriptEntrySchema).max(DEBRIEF_DEFAULTS.maxEntries),
  measured: z.array(InstrumentIdSchema).max(16).default([]),
})

export const DiagnosisEvaluationSchema = z.object({
  primary: z.object({
    verdict: PrimaryVerdictSchema,
    comment: z.string(),
  }),
  differentials: z.array(
    z.object({
      id: z.string(),
      named: z.boolean(),
      given: z.string(),
      clue: z.string(),
    }),
  ),
  extraDifferentials: z.array(
    z.object({
      given: z.string(),
      plausible: z.boolean(),
    }),
  ),
  reasoning: z.object({
    rating: RatingSchema,
    comment: z.string(),
  }),
  nextSteps: z.array(z.string()),
})

export type DiagnosisPart = z.infer<typeof DiagnosisPartSchema>
export type PrimaryVerdict = z.infer<typeof PrimaryVerdictSchema>
export type DiagnosisTone = z.infer<typeof DiagnosisToneSchema>
export type DiagnosisAnswer = z.infer<typeof DiagnosisAnswerSchema>
export type DiagnosisReviewRequest = z.infer<typeof DiagnosisReviewRequestSchema>
export type DiagnosisEvaluation = z.infer<typeof DiagnosisEvaluationSchema>
