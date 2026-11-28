import { z } from 'zod'
import { DEBRIEF_DEFAULTS } from '../config/debrief'
import { TranscriptEntrySchema } from './transcript'

export const VerdictSchema = z.enum(['covered', 'partial', 'missed'])
export const RatingSchema = z.enum(['developing', 'competent', 'strong'])

export const DebriefEvaluationSchema = z.object({
  items: z.array(
    z.object({
      id: z.string(),
      verdict: VerdictSchema,
      evidence: z.string(),
    }),
  ),
  communication: z.object({
    empathy: RatingSchema,
    structure: RatingSchema,
    clarity: RatingSchema,
  }),
  strengths: z.array(z.string()),
  improvements: z.array(z.string()),
  summary: z.string(),
})

export const DebriefRequestSchema = z.object({
  caseId: z.string().trim().min(1).max(64),
  transcript: z.array(TranscriptEntrySchema).max(DEBRIEF_DEFAULTS.maxEntries),
  durationMs: z.number().nonnegative().max(DEBRIEF_DEFAULTS.maxDurationMs),
})

export const DebriefEnvSchema = z.object({
  ANTHROPIC_API_KEY: z.string().trim().optional(),
  DEBRIEF_MODEL: z
    .string()
    .trim()
    .transform((value) => value || DEBRIEF_DEFAULTS.model)
    .default(DEBRIEF_DEFAULTS.model),
})

export type Verdict = z.infer<typeof VerdictSchema>
export type Rating = z.infer<typeof RatingSchema>
export type DebriefEvaluation = z.infer<typeof DebriefEvaluationSchema>
export type DebriefRequest = z.infer<typeof DebriefRequestSchema>
