import { z } from 'zod'

export const LiveKitTokenRequestSchema = z.object({
  room: z.string().trim().min(1).max(128),
  identity: z.string().trim().min(1).max(128),
  caseId: z.string().trim().min(1).max(64).optional(),
})

export type LiveKitTokenRequest = z.infer<typeof LiveKitTokenRequestSchema>
