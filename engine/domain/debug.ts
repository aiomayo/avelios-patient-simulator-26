import {
  DEBUG_MAX_ERRORS,
  DEBUG_MAX_LOOKS,
  DEBUG_MAX_MOVES,
  DEBUG_MAX_TURNS,
} from '../config/debug'
import {
  FINGER_NAMES,
  type AvatarBody,
  type BodyCommand,
  type BodyMoment,
  type LimbCommand,
} from '../schemas/avatar'
import type { PatientCase } from '../schemas/case'
import {
  DEBUG_IDLE_MOTIONS,
  type DebugIdleMotion,
  type DebugLook,
  type DebugMessage,
  type DebugMetric,
  type DebugPersona,
  type DebugPipeline,
  type DebugState,
  type DebugSttStats,
  type DebugTurn,
} from '../schemas/debug'
import { describeLimbs } from './limbs'
import { describePosture } from './posture'
import type { VoiceConfig } from './voice'

export type DebugSegmentKey = 'turnEnd' | 'llm' | 'tts'

export interface DebugSegment {
  key: DebugSegmentKey
  ms: number
}

export interface DebugSummary {
  turns: number
  lastMs: number | null
  averageMs: number | null
  promptTokens: number
  completionTokens: number
}

function noIdle(): Record<DebugIdleMotion, number> {
  return Object.fromEntries(DEBUG_IDLE_MOTIONS.map((motion) => [motion, 0])) as Record<
    DebugIdleMotion,
    number
  >
}

export const EMPTY_DEBUG_STATE: DebugState = {
  pipeline: null,
  runtime: null,
  turns: [],
  pendingStt: null,
  errors: [],
  count: 0,
  persona: null,
  moves: [],
  moveCount: 0,
  looks: [],
  lookCount: 0,
  idle: noIdle(),
}

function host(url: string): string {
  try {
    return new URL(url).host
  } catch {
    return url
  }
}

export function describePipeline(config: VoiceConfig, voice = config.tts.voice): DebugPipeline {
  const provider = config.server
  return {
    stt: {
      provider,
      model: config.stt.model,
      endpoint: host(config.stt.baseURL),
      language: config.stt.language,
    },
    llm:
      config.llm.provider === 'ollama'
        ? { provider: 'ollama', model: config.llm.model, endpoint: host(config.llm.baseURL) }
        : { provider: 'anthropic', model: config.llm.model },
    tts: {
      provider,
      model: config.tts.model,
      endpoint: host(config.tts.baseURL),
      voice,
    },
  }
}

export function describePersona(
  patientCase: Pick<PatientCase, 'manner' | 'avatar'> | undefined,
  config: Pick<VoiceConfig, 'avatarControl' | 'cameraControl'>,
): DebugPersona {
  return {
    mood: patientCase?.avatar.mood ?? 'neutral',
    manner: patientCase?.manner,
    bodyControl: config.avatarControl,
    cameraControl: config.cameraControl,
  }
}

function measured(ms: number): number | null {
  return ms >= 0 ? ms : null
}

function addStt(current: DebugSttStats | null, next: DebugSttStats): DebugSttStats {
  if (!current) return next
  return {
    durationMs: current.durationMs + next.durationMs,
    audioDurationMs: current.audioDurationMs + next.audioDurationMs,
  }
}

function mergeMetric(turn: DebugTurn, metric: Exclude<DebugMetric, { type: 'stt_metrics' }>) {
  if (metric.type === 'eou_metrics') {
    return {
      ...turn,
      turnEndMs: measured(metric.endOfUtteranceDelayMs),
      transcriptionMs: measured(metric.transcriptionDelayMs),
    }
  }

  if (metric.type === 'llm_metrics') {
    const previous = turn.llm
    return {
      ...turn,
      cancelled: turn.cancelled || metric.cancelled,
      llm: {
        ttftMs: previous?.ttftMs ?? measured(metric.ttftMs),
        durationMs: (previous?.durationMs ?? 0) + metric.durationMs,
        promptTokens: (previous?.promptTokens ?? 0) + metric.promptTokens,
        completionTokens: (previous?.completionTokens ?? 0) + metric.completionTokens,
        tokensPerSecond: metric.tokensPerSecond,
      },
    }
  }

  const previous = turn.tts
  return {
    ...turn,
    cancelled: turn.cancelled || metric.cancelled,
    tts: {
      ttfbMs: previous?.ttfbMs ?? measured(metric.ttfbMs),
      durationMs: (previous?.durationMs ?? 0) + metric.durationMs,
      audioDurationMs: (previous?.audioDurationMs ?? 0) + metric.audioDurationMs,
      characters: (previous?.characters ?? 0) + metric.charactersCount,
    },
  }
}

export function applyDebugMessage(state: DebugState, message: DebugMessage): DebugState {
  if (message.kind === 'pipeline') {
    return {
      ...state,
      pipeline: message.pipeline,
      runtime: message.runtime,
      persona: message.persona ?? state.persona,
    }
  }

  if (message.kind === 'body') {
    const index = state.moveCount + 1
    const move = {
      index,
      source: message.source,
      reason: message.reason.trim(),
      command: message.command,
      body: message.move.body,
      moment: message.move.moment,
    }
    return {
      ...state,
      moves: [...state.moves, move].slice(-DEBUG_MAX_MOVES),
      moveCount: index,
    }
  }

  if (message.kind === 'look') {
    const index = state.lookCount + 1
    const look: DebugLook = { index, reason: message.reason.trim(), photos: message.photos }
    if (message.width) look.width = message.width
    return { ...state, looks: [...state.looks, look].slice(-DEBUG_MAX_LOOKS), lookCount: index }
  }

  if (message.kind === 'idle') {
    return { ...state, idle: { ...state.idle, [message.motion]: state.idle[message.motion] + 1 } }
  }

  if (message.kind === 'error') {
    const { source, message: text, recoverable } = message
    return {
      ...state,
      errors: [...state.errors, { source, message: text, recoverable }].slice(-DEBUG_MAX_ERRORS),
    }
  }

  if (message.kind === 'reply') {
    const last = state.turns.at(-1)
    if (!last || last.e2eMs !== null) return state
    return { ...state, turns: [...state.turns.slice(0, -1), { ...last, e2eMs: message.e2eMs }] }
  }

  const { metric } = message
  if (metric.type === 'stt_metrics') {
    return {
      ...state,
      pendingStt: addStt(state.pendingStt, {
        durationMs: metric.durationMs,
        audioDurationMs: metric.audioDurationMs,
      }),
    }
  }

  const id = metric.speechId ?? `turn-${state.count + 1}`
  const position = state.turns.findIndex((turn) => turn.id === id)
  if (position >= 0) {
    const turns = [...state.turns]
    turns[position] = mergeMetric(state.turns[position]!, metric)
    return { ...state, turns }
  }

  const created: DebugTurn = {
    id,
    index: state.count + 1,
    turnEndMs: null,
    transcriptionMs: null,
    stt: state.pendingStt,
    llm: null,
    tts: null,
    e2eMs: null,
    cancelled: false,
  }
  return {
    ...state,
    turns: [...state.turns, mergeMetric(created, metric)].slice(-DEBUG_MAX_TURNS),
    pendingStt: null,
    count: state.count + 1,
  }
}

export function toReplyDebugMessage(metrics?: {
  e2eLatency?: number
}): Extract<DebugMessage, { kind: 'reply' }> | null {
  const seconds = metrics?.e2eLatency
  if (seconds === undefined || !Number.isFinite(seconds) || seconds < 0) return null
  return { kind: 'reply', e2eMs: Math.round(seconds * 1000) }
}

export function turnSegments(turn: DebugTurn): DebugSegment[] {
  const parts: Array<[DebugSegmentKey, number | null | undefined]> = [
    ['turnEnd', turn.turnEndMs],
    ['llm', turn.llm?.ttftMs],
    ['tts', turn.tts?.ttfbMs],
  ]
  return parts.flatMap(([key, ms]) => (typeof ms === 'number' ? [{ key, ms }] : []))
}

export function turnResponseMs(turn: DebugTurn): number | null {
  if (turn.e2eMs !== null) return turn.e2eMs
  const segments = turnSegments(turn)
  if (segments.length < 3) return null
  return segments.reduce((total, segment) => total + segment.ms, 0)
}

export function summarizeTurns(turns: DebugTurn[]): DebugSummary {
  const responses = turns.flatMap((turn) => {
    const ms = turnResponseMs(turn)
    return ms === null ? [] : [ms]
  })
  const total = responses.reduce((sum, ms) => sum + ms, 0)
  return {
    turns: turns.length,
    lastMs: responses.at(-1) ?? null,
    averageMs: responses.length > 0 ? total / responses.length : null,
    promptTokens: turns.reduce((sum, turn) => sum + (turn.llm?.promptTokens ?? 0), 0),
    completionTokens: turns.reduce((sum, turn) => sum + (turn.llm?.completionTokens ?? 0), 0),
  }
}

const COMMAND_PARTS = ['mood', 'face', 'eyes', 'gaze', 'head', 'hands', 'pace'] as const

function describeLimbCommand(limb: LimbCommand): string {
  const direction =
    limb.heading !== undefined
      ? ` heading ${limb.heading}°`
      : limb.direction && limb.direction !== 'front'
        ? ` ${limb.direction}`
        : ''
  const parts = [`${limb.limb.replaceAll('_', ' ')} ${limb.raise}°${direction}`]
  if (limb.bend) parts.push(`bend ${limb.bend}°`)
  if (limb.rotation) parts.push(`rotation ${limb.rotation}°`)
  if (limb.shrug) parts.push(`shrug ${limb.shrug}`)
  if (limb.palm) parts.push(`palm ${limb.palm}`)
  if (limb.wrist) parts.push(`wrist ${limb.wrist}°`)
  if (limb.hand) parts.push(`hand ${limb.hand.replaceAll('_', ' ')}`)
  const fingers = FINGER_NAMES.flatMap((finger) => {
    const curl = limb.fingers?.[finger]
    return curl === undefined ? [] : [`${finger} ${curl}`]
  })
  if (fingers.length > 0) parts.push(`fingers ${fingers.join(' ')}`)
  if (limb.spread) parts.push(`spread ${limb.spread}`)
  return parts.join(', ')
}

function describeAngleCommand(
  name: string,
  angles: Partial<Record<string, number>> | undefined,
): string[] {
  if (!angles) return []
  const values = Object.entries(angles).flatMap(([key, value]) =>
    value === undefined ? [] : [`${key} ${value}°`],
  )
  return [`${name} ${values.length > 0 ? values.join(' ') : 'straight'}`]
}

export function describeBodyCommand(command: BodyCommand): string[] {
  const parts = COMMAND_PARTS.flatMap((part) => {
    const value = command[part]
    return value ? [`${part} ${value.replaceAll('_', ' ')}`] : []
  })
  parts.push(...describeAngleCommand('head angle', command.head_angle))
  parts.push(...describeAngleCommand('torso', command.torso))
  if (command.limbs) parts.push(...command.limbs.map(describeLimbCommand))
  if (command.hold) parts.push('held')
  else if (command.seconds !== undefined) parts.push(`${command.seconds} s`)
  return parts
}

const HELD_PARTS = ['face', 'eyes', 'gaze', 'hands'] as const
const RESTING: Pick<AvatarBody, (typeof HELD_PARTS)[number]> = {
  face: 'relaxed',
  eyes: 'open',
  gaze: 'student',
  hands: 'rest',
}

export function describeMoveOutcome(body: AvatarBody, moment: BodyMoment | null): string {
  const held: BodyCommand = { mood: body.mood }
  for (const part of HELD_PARTS) {
    if (body[part] !== RESTING[part]) Object.assign(held, { [part]: body[part] })
  }
  const holds = [
    ...describeBodyCommand(held),
    ...describePosture(body),
    ...describeLimbs(body.limbs),
  ]
  const now = `Holds ${holds.join(', ')}`
  if (!moment) return now
  const { seconds, ...brief } = moment
  const parts = describeBodyCommand(brief)
  if (parts.length === 0) return now
  return `For ${seconds} s: ${parts.join(', ')}. ${now}`
}

export function formatDuration(ms: number | null | undefined): string {
  if (ms === null || ms === undefined) return '–'
  if (ms < 1000) return `${Math.round(ms)} ms`
  return `${(ms / 1000).toFixed(2)} s`
}
