import {
  BODY_MOMENT_SECONDS,
  CLOSE_UP_FACES,
  EXPRESSION_MOODS,
  FACE_LABELS,
  GAZE_LABELS,
  GAZE_LIMITS,
  HANDS_FRAMES,
  HANDS_LABELS,
  HEAD_LABELS,
  HOLDABLE_FACES,
  HOLDABLE_HANDS,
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
} from '../schemas/avatar'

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
  return { mood, face: 'relaxed', eyes: 'open', gaze: 'student', hands: 'rest' }
}

export function describeInitialBody(body: AvatarBody): string {
  return `At the start: face ${FACE_LABELS[body.face]}; eyes ${body.eyes}; ${GAZE_LABELS[body.gaze]}; ${HANDS_LABELS[body.hands]}.`
}

export function moveBody(body: AvatarBody, command: BodyCommand): BodyMove {
  const hold = command.hold === true
  const next: AvatarBody = { ...body }
  const moment: Omit<BodyMoment, 'seconds'> = {}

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
  }

  if (command.head) moment.head = command.head

  const brief = Object.keys(moment).length > 0
  return { body: next, moment: brief ? { ...moment, seconds: BODY_MOMENT_SECONDS } : null }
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
}

export function chooseFrame(input: FrameInput): AvatarFrame {
  if (input.hands !== 'rest') return HANDS_FRAMES[input.hands]
  return input.eyes === 'closed' || CLOSE_UP_FACES.includes(input.face) ? 'face' : 'bust'
}

export function describeBody(body: AvatarBody, moment: BodyMoment | null = null): string {
  const now = [
    `mood ${body.mood}`,
    `face ${FACE_LABELS[body.face]}`,
    `eyes ${body.eyes}`,
    GAZE_LABELS[body.gaze],
    HANDS_LABELS[body.hands],
  ].join('; ')
  const done = `Done. Your body now: ${now}.`
  const brief = moment ? momentParts(moment) : []
  if (!moment || brief.length === 0) return done
  return `${done} For about ${moment.seconds} seconds you are also ${brief.join(', ')}, then you go back to that.`
}
