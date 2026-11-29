import { z } from 'zod'
import {
  AvatarMoodSchema,
  BodyCommandSchema,
  BodyMoveSchema,
  type AvatarBody,
  type BodyCommand,
  type BodyMoment,
} from './avatar'

export const DEBUG_IDLE_MOTIONS = ['glance', 'nod', 'eye_contact', 'talking_hands'] as const

export const DEBUG_MOVE_SOURCES = ['llm', 'script', 'release'] as const

export const DebugStageSchema = z.object({
  provider: z.string(),
  model: z.string(),
  endpoint: z.string().optional(),
  voice: z.string().optional(),
  language: z.string().optional(),
})

export const DebugPipelineSchema = z.object({
  stt: DebugStageSchema,
  llm: DebugStageSchema,
  tts: DebugStageSchema,
})

export const DebugRuntimeSchema = z.object({
  agents: z.string(),
  node: z.string(),
  room: z.string(),
  caseId: z.string().optional(),
})

export const DebugPersonaSchema = z.object({
  mood: AvatarMoodSchema,
  manner: z.string().optional(),
  bodyControl: z.boolean(),
  cameraControl: z.boolean().optional(),
})

export const DebugIdleMotionSchema = z.enum(DEBUG_IDLE_MOTIONS)

export const DebugMoveSourceSchema = z.enum(DEBUG_MOVE_SOURCES)

const speechId = z.string().nullish()

export const DebugMetricSchema = z.discriminatedUnion('type', [
  z.object({
    type: z.literal('llm_metrics'),
    speechId,
    ttftMs: z.number(),
    durationMs: z.number(),
    promptTokens: z.number(),
    completionTokens: z.number(),
    tokensPerSecond: z.number(),
    cancelled: z.boolean(),
  }),
  z.object({
    type: z.literal('tts_metrics'),
    speechId,
    ttfbMs: z.number(),
    durationMs: z.number(),
    audioDurationMs: z.number(),
    charactersCount: z.number(),
    cancelled: z.boolean(),
  }),
  z.object({
    type: z.literal('stt_metrics'),
    durationMs: z.number(),
    audioDurationMs: z.number(),
  }),
  z.object({
    type: z.literal('eou_metrics'),
    speechId,
    endOfUtteranceDelayMs: z.number(),
    transcriptionDelayMs: z.number(),
  }),
])

export const DebugMessageSchema = z.discriminatedUnion('kind', [
  z.object({
    kind: z.literal('pipeline'),
    pipeline: DebugPipelineSchema,
    runtime: DebugRuntimeSchema,
    persona: DebugPersonaSchema.optional(),
  }),
  z.object({ kind: z.literal('metric'), metric: DebugMetricSchema }),
  z.object({ kind: z.literal('reply'), e2eMs: z.number().nonnegative() }),
  z.object({
    kind: z.literal('body'),
    source: DebugMoveSourceSchema,
    reason: z.string(),
    command: BodyCommandSchema,
    move: BodyMoveSchema,
  }),
  z.object({ kind: z.literal('idle'), motion: DebugIdleMotionSchema }),
  z.object({
    kind: z.literal('look'),
    reason: z.string(),
    photos: z.number().int().nonnegative(),
    width: z.number().int().positive().optional(),
  }),
  z.object({
    kind: z.literal('error'),
    source: z.string(),
    message: z.string(),
    recoverable: z.boolean(),
  }),
])

export type DebugStage = z.infer<typeof DebugStageSchema>
export type DebugPipeline = z.infer<typeof DebugPipelineSchema>
export type DebugRuntime = z.infer<typeof DebugRuntimeSchema>
export type DebugMetric = z.infer<typeof DebugMetricSchema>
export type DebugMessage = z.infer<typeof DebugMessageSchema>
export type DebugPersona = z.infer<typeof DebugPersonaSchema>
export type DebugIdleMotion = z.infer<typeof DebugIdleMotionSchema>
export type DebugMoveSource = z.infer<typeof DebugMoveSourceSchema>

export interface DebugBodyMove {
  index: number
  source: DebugMoveSource
  reason: string
  command: BodyCommand
  body: AvatarBody
  moment: BodyMoment | null
}

export interface DebugLook {
  index: number
  reason: string
  photos: number
  width?: number
}

export interface DebugSttStats {
  durationMs: number
  audioDurationMs: number
}

export interface DebugLlmStats {
  ttftMs: number | null
  durationMs: number
  promptTokens: number
  completionTokens: number
  tokensPerSecond: number
}

export interface DebugTtsStats {
  ttfbMs: number | null
  durationMs: number
  audioDurationMs: number
  characters: number
}

export interface DebugTurn {
  id: string
  index: number
  turnEndMs: number | null
  transcriptionMs: number | null
  stt: DebugSttStats | null
  llm: DebugLlmStats | null
  tts: DebugTtsStats | null
  e2eMs: number | null
  cancelled: boolean
}

export interface DebugError {
  source: string
  message: string
  recoverable: boolean
}

export interface DebugState {
  pipeline: DebugPipeline | null
  runtime: DebugRuntime | null
  turns: DebugTurn[]
  pendingStt: DebugSttStats | null
  errors: DebugError[]
  count: number
  persona: DebugPersona | null
  moves: DebugBodyMove[]
  moveCount: number
  looks: DebugLook[]
  lookCount: number
  idle: Record<DebugIdleMotion, number>
}
