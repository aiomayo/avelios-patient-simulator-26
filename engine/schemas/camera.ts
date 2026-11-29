import { z } from 'zod'

export const CameraToolSchema = z.object({
  reason: z.string().describe('What you want to see, in a few words.'),
})

export type CameraToolCall = z.infer<typeof CameraToolSchema>
