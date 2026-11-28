import { z } from 'zod'

export const INSTRUMENT_IDS = ['pulse', 'bp', 'spo2', 'temp'] as const

export const InstrumentIdSchema = z.enum(INSTRUMENT_IDS)

export const ReadingSchema = z.object({
  instrument: InstrumentIdSchema,
  label: z.string().min(1),
  value: z.string().min(1),
  unit: z.string(),
})

export const MeasureRequestSchema = z.object({
  instrument: InstrumentIdSchema,
})

export const VitalsReviewRequestSchema = z.object({
  measured: z.array(InstrumentIdSchema).max(INSTRUMENT_IDS.length),
})

export const VITAL_VERDICTS = ['well-chosen', 'not-needed', 'missed', 'rightly-skipped'] as const

export const VitalVerdictSchema = z.enum(VITAL_VERDICTS)

export const VitalReviewSchema = z.object({
  instrument: InstrumentIdSchema,
  label: z.string().min(1),
  verdict: VitalVerdictSchema,
  rationale: z.string().min(1),
  reading: ReadingSchema.optional(),
})

export type InstrumentId = z.infer<typeof InstrumentIdSchema>
export type Reading = z.infer<typeof ReadingSchema>
export type MeasureRequest = z.infer<typeof MeasureRequestSchema>
export type VitalsReviewRequest = z.infer<typeof VitalsReviewRequestSchema>
export type VitalVerdict = z.infer<typeof VitalVerdictSchema>
export type VitalReview = z.infer<typeof VitalReviewSchema>
