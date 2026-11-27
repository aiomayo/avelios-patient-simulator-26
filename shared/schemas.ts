import { z } from 'zod'

export const LiveKitTokenRequestSchema = z.object({
  room: z.string().trim().min(1).max(128),
  identity: z.string().trim().min(1).max(128),
})

export type LiveKitTokenRequest = z.infer<typeof LiveKitTokenRequestSchema>
