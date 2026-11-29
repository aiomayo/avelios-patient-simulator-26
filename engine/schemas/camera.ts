import { z } from 'zod'

export const CameraToolSchema = z.object({
  reason: z.string().describe('What you want to see, in a few words.'),
})

export type CameraToolCall = z.infer<typeof CameraToolSchema>

export const SELF_VIEW_EDGES = ['left', 'right', 'top', 'bottom'] as const

export const SelfViewDockSchema = z.object({
  edge: z.enum(SELF_VIEW_EDGES),
  along: z.number().min(0).max(1),
})

export type SelfViewDock = z.infer<typeof SelfViewDockSchema>
export type SelfViewEdge = SelfViewDock['edge']
