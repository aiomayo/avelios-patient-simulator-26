import { z } from 'zod'
import { SESSION_LIMITS } from '../config/session'
import { CaseSummarySchema } from './case'
import { DiagnosisAnswerSchema, DiagnosisReportSchema } from './diagnosis'
import { ReadingSchema, VitalReviewSchema } from './instrument'
import { TranscriptEntrySchema } from './transcript'

export const TimedReadingSchema = ReadingSchema.extend({
  at: z.number().nonnegative(),
})

export const SessionDraftSchema = z.object({
  patient: CaseSummarySchema,
  entries: z.array(TranscriptEntrySchema).max(SESSION_LIMITS.entries),
  readings: z.array(TimedReadingSchema).max(SESSION_LIMITS.readings),
  durationMs: z.number().int().nonnegative().max(SESSION_LIMITS.maxDurationMs),
})

export const SessionUpdateSchema = z.object({
  answer: DiagnosisAnswerSchema.nullable().optional(),
  diagnosisReview: DiagnosisReportSchema.nullable().optional(),
  vitalsReview: z.array(VitalReviewSchema).nullable().optional(),
})

export const SessionRecordSchema = SessionDraftSchema.extend({
  id: z.string().min(1),
  createdAt: z.string().min(1),
  answer: DiagnosisAnswerSchema.nullable(),
  diagnosisReview: DiagnosisReportSchema.nullable(),
  vitalsReview: z.array(VitalReviewSchema).nullable(),
})

export const SessionSummarySchema = z.object({
  id: z.string().min(1),
  createdAt: z.string().min(1),
  patient: CaseSummarySchema,
  durationMs: z.number().int().nonnegative(),
  diagnosis: z.string().nullable(),
  scorePercent: z.number().nullable(),
})

export type TimedReading = z.infer<typeof TimedReadingSchema>
export type SessionDraft = z.infer<typeof SessionDraftSchema>
export type SessionUpdate = z.infer<typeof SessionUpdateSchema>
export type SessionRecord = z.infer<typeof SessionRecordSchema>
export type SessionSummary = z.infer<typeof SessionSummarySchema>
