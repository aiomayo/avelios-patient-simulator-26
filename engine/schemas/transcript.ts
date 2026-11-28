import { z } from 'zod'

export const SpeakerSchema = z.enum(['student', 'patient'])

export const TranscriptEntrySchema = z.object({
  id: z.string().min(1).max(128),
  speaker: SpeakerSchema,
  text: z.string().max(4000),
  final: z.boolean(),
  at: z.number().nonnegative(),
})

export type Speaker = z.infer<typeof SpeakerSchema>
export type TranscriptEntry = z.infer<typeof TranscriptEntrySchema>
