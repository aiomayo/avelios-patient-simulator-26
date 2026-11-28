import {
  BODY_MOMENT_LIMITS,
  BODY_MOMENT_SECONDS,
  CLOSE_UP_FACES,
  EXPRESSION_MOODS,
  FACE_LABELS,
  FRAME_REACH,
  GAZE_LABELS,
  GAZE_LIMITS,
  HANDS_FRAMES,
  HANDS_LABELS,
  HEAD_LABELS,
  HOLDABLE_FACES,
  HOLDABLE_HANDS,
  MOVE_STAGING,
  SPOTLIGHT_FRAMES,
  SPOTLIGHT_TIMING,
} from '../config/avatar'
import type {
  AvatarBody,
  AvatarFace,
  AvatarFrame,
  AvatarHands,
  AvatarMood,
  BodyCommand,
  BodyMoment,
  BodyMove,
  LimbPoses,
  LimbSide,
} from '../schemas/avatar'
import { describeLimbs, resolveLimbs } from './limbs'

export type AvatarAttention = 'student' | 'away' | 'rest'

export interface AvatarCueInput {
  live: boolean
  patientState: 'initializing' | 'idle' | 'listening' | 'thinking' | 'speaking'
  studentSpeaking: boolean
}

export interface AvatarCue {
  speaking: boolean
  attention: AvatarAttention
}

export interface Point {
  x: number
  y: number
}

export interface Gaze {
  yaw: number
  pitch: number
}

export function moodFromExpression(
  raw: string | undefined | null,
  fallback: AvatarMood,
): AvatarMood {
  if (!raw) return fallback
  let parsed: unknown
  try {
    parsed = JSON.parse(raw)
  } catch {
    return fallback
  }
  if (typeof parsed !== 'object' || parsed === null) return fallback
  const mood = (parsed as { mood?: unknown }).mood
  if (typeof mood !== 'string' || !Object.hasOwn(EXPRESSION_MOODS, mood)) return fallback
  return EXPRESSION_MOODS[mood] ?? fallback
}

export function avatarCue(input: AvatarCueInput): AvatarCue {
  if (!input.live) return { speaking: false, attention: 'rest' }
  if (input.patientState === 'speaking') return { speaking: true, attention: 'student' }
  if (input.patientState === 'thinking') return { speaking: false, attention: 'away' }
  return { speaking: false, attention: input.studentSpeaking ? 'student' : 'rest' }
}

export function gazeToward(origin: Point, pointer: Point, reach: number): Gaze {
  if (!(reach > 0)) return { yaw: 0, pitch: 0 }
  const x = (pointer.x - origin.x) / reach
  const y = (pointer.y - origin.y) / reach
  const distance = Math.hypot(x, y)
  if (!Number.isFinite(distance) || distance === 0) return { yaw: 0, pitch: 0 }
  const scale = distance > 1 ? 1 / distance : 1
  return { yaw: x * scale * GAZE_LIMITS.yaw, pitch: y * scale * GAZE_LIMITS.pitch }
}

export function initialBody(mood: AvatarMood): AvatarBody {
  return { mood, face: 'relaxed', eyes: 'open', gaze: 'student', hands: 'rest', limbs: {} }
}

export function describeInitialBody(body: AvatarBody): string {
  return `At the start: face ${FACE_LABELS[body.face]}; eyes ${body.eyes}; ${GAZE_LABELS[body.gaze]}; ${HANDS_LABELS[body.hands]}.`
}

const ARMS: readonly LimbSide[] = ['left_arm', 'right_arm']

function without(limbs: LimbPoses, sides: readonly LimbSide[]): LimbPoses {
  return Object.fromEntries(
    Object.entries(limbs).filter(([side]) => !sides.includes(side as LimbSide)),
  ) as LimbPoses
}

const OTHER_LEG: Partial<Record<LimbSide, LimbSide>> = {
  left_leg: 'right_leg',
  right_leg: 'left_leg',
}

function momentSeconds(seconds: number | undefined): number {
  if (typeof seconds !== 'number' || !Number.isFinite(seconds)) return BODY_MOMENT_SECONDS
  return Math.min(BODY_MOMENT_LIMITS.max, Math.max(BODY_MOMENT_LIMITS.min, seconds))
}

export function moveBody(body: AvatarBody, command: BodyCommand): BodyMove {
  const hold = command.hold === true
  const next: AvatarBody = { ...body, limbs: { ...body.limbs } }
  const moment: Omit<BodyMoment, 'seconds'> = {}
  const notes: string[] = []

  if (command.mood) next.mood = command.mood
  if (command.eyes) next.eyes = command.eyes

  if (command.face) {
    if (command.face === 'relaxed' || (hold && HOLDABLE_FACES.includes(command.face))) {
      next.face = command.face
    } else {
      next.face = 'relaxed'
      moment.face = command.face
    }
  }

  if (command.gaze) {
    if (command.gaze === 'student' || hold) {
      next.gaze = command.gaze
    } else {
      next.gaze = 'student'
      moment.gaze = command.gaze
    }
  }

  if (command.hands) {
    if (command.hands === 'rest' || (hold && HOLDABLE_HANDS.includes(command.hands))) {
      next.hands = command.hands
    } else {
      next.hands = 'rest'
      moment.hands = command.hands
    }
    if (command.hands === 'rest') next.limbs = without(next.limbs, ARMS)
  }

  if (command.head) moment.head = command.head

  if (command.limbs) {
    const resolved = resolveLimbs(command.limbs)
    notes.push(...resolved.notes)
    next.limbs = without(next.limbs, resolved.rested)
    const brief: LimbPoses = {}
    for (const [side, pose] of Object.entries(resolved.poses) as [
      LimbSide,
      LimbPoses[LimbSide],
    ][]) {
      const other = OTHER_LEG[side]
      if (other && next.limbs[other]) {
        next.limbs = without(next.limbs, [other])
        notes.push(`You put your ${other.replace('_', ' ')} down to stand on it.`)
      }
      if (hold) next.limbs[side] = pose
      else {
        next.limbs = without(next.limbs, [side])
        brief[side] = pose
      }
    }
    if (!command.hands && ARMS.some((arm) => resolved.poses[arm])) next.hands = 'rest'
    if (Object.keys(brief).length > 0) moment.limbs = brief
  }

  const brief = Object.keys(moment).length > 0
  const move: BodyMove = {
    body: next,
    moment: brief ? { ...moment, seconds: momentSeconds(command.seconds) } : null,
  }
  if (notes.length > 0) move.notes = notes
  return move
}

function momentParts(moment: BodyMoment): string[] {
  const parts: string[] = []
  if (moment.face) parts.push(FACE_LABELS[moment.face])
  if (moment.gaze) parts.push(GAZE_LABELS[moment.gaze])
  if (moment.head) parts.push(HEAD_LABELS[moment.head])
  if (moment.hands) parts.push(HANDS_LABELS[moment.hands])
  return parts
}

export interface FrameInput {
  hands: AvatarHands
  face: AvatarFace
  eyes: AvatarBody['eyes']
  limbs?: LimbPoses
}

export function chooseFrame(input: FrameInput): AvatarFrame {
  const limbs = input.limbs ?? {}
  if (limbs.left_leg || limbs.right_leg) return 'full'
  if (input.hands !== 'rest') return HANDS_FRAMES[input.hands]
  if (limbs.left_arm || limbs.right_arm) return 'raised'
  return input.eyes === 'closed' || CLOSE_UP_FACES.includes(input.face) ? 'face' : 'bust'
}

export function spotlights(frame: AvatarFrame): boolean {
  return SPOTLIGHT_FRAMES.includes(frame)
}

export interface SpotlightInput {
  on: boolean
  wanted: boolean
  onSince: number
  now: number
}

export function spotlightWait(input: SpotlightInput): number | null {
  if (input.on === input.wanted) return null
  if (input.wanted) return 0
  const held = input.onSince + SPOTLIGHT_TIMING.minMs - input.now
  return Math.max(SPOTLIGHT_TIMING.lingerMs, held)
}

export type MoveOrder = 'frame_first' | 'move_first' | 'together'

export function moveOrder(from: AvatarFrame, to: AvatarFrame): MoveOrder {
  const change = FRAME_REACH[to] - FRAME_REACH[from]
  if (change > 0) return 'frame_first'
  if (change < 0) return 'move_first'
  return 'together'
}

export interface StagingInput {
  sinceStaged: number
  sinceResize: number
  cameraOnShot: boolean
}

export function readyToMove(input: StagingInput): boolean {
  if (input.sinceStaged >= MOVE_STAGING.maxLeadMs) return true
  return (
    input.sinceStaged >= MOVE_STAGING.minLeadMs &&
    input.sinceResize >= MOVE_STAGING.quietMs &&
    input.cameraOnShot
  )
}

function yours(phrase: string): string {
  return phrase.startsWith('both') ? phrase : `your ${phrase}`
}

export function describeBody(
  body: AvatarBody,
  moment: BodyMoment | null = null,
  notes: readonly string[] = [],
): string {
  const limbs = describeLimbs(body.limbs ?? {})
  const armsPosed = ARMS.some((arm) => body.limbs?.[arm])
  const now = [
    `mood ${body.mood}`,
    `face ${FACE_LABELS[body.face]}`,
    `eyes ${body.eyes}`,
    GAZE_LABELS[body.gaze],
    ...(body.hands === 'rest' && armsPosed ? [] : [HANDS_LABELS[body.hands]]),
    ...limbs,
  ].join('; ')
  const sentences = [`Done. Your body now: ${now}.`]
  if (moment) {
    const states = momentParts(moment)
    const poses = describeLimbs(moment.limbs ?? {}).map(yours)
    const clauses = [
      ...(states.length > 0 ? [`you are also ${states.join(', ')}`] : []),
      ...(poses.length > 0 ? [`you hold ${poses.join(', ')}`] : []),
    ]
    if (clauses.length > 0)
      sentences.push(
        `For about ${moment.seconds} seconds ${clauses.join(' and ')}, then you go back to that.`,
      )
  }
  sentences.push(...notes)
  return sentences.join(' ')
}
