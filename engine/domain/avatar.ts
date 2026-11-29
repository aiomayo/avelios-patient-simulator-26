import {
  BODY_MOMENT_LIMITS,
  BODY_MOMENT_SECONDS,
  BODY_PACE_ORDER,
  CLOSE_UP_FACES,
  EXPRESSION_MOODS,
  FACE_LABELS,
  FRAME_MOTION,
  FRAME_REACH,
  GAZE_LABELS,
  GAZE_LIMITS,
  HANDS_FRAMES,
  HANDS_LABELS,
  HEAD_LABELS,
  HOLDABLE_FACES,
  HOLDABLE_HANDS,
  LIMB_LABELS,
  LIMB_PAIRS,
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
  BodyPace,
  LimbPoses,
  LimbSide,
} from '../schemas/avatar'
import { LIMB_SIDES } from '../schemas/avatar'
import { describeLimbs, limbSteps, resolveLimbs } from './limbs'
import { describePosture, limitHeadAngle, limitTorso } from './posture'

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
  return {
    speaking: false,
    attention: input.studentSpeaking ? 'student' : 'rest',
  }
}

export function gazeToward(origin: Point, pointer: Point, reach: number): Gaze {
  if (!(reach > 0)) return { yaw: 0, pitch: 0 }
  const x = (pointer.x - origin.x) / reach
  const y = (pointer.y - origin.y) / reach
  const distance = Math.hypot(x, y)
  if (!Number.isFinite(distance) || distance === 0) return { yaw: 0, pitch: 0 }
  const scale = distance > 1 ? 1 / distance : 1
  return {
    yaw: x * scale * GAZE_LIMITS.yaw,
    pitch: y * scale * GAZE_LIMITS.pitch,
  }
}

export function initialBody(mood: AvatarMood): AvatarBody {
  return {
    mood,
    face: 'relaxed',
    eyes: 'open',
    gaze: 'student',
    hands: 'rest',
    limbs: {},
    head_angle: null,
    torso: null,
    pace: 'normal',
  }
}

export interface BodyRelease {
  at: number
  pace: BodyPace
}

export interface BodyReleases {
  face?: BodyRelease
  gaze?: BodyRelease
  hands?: BodyRelease
  head_angle?: BodyRelease
  torso?: BodyRelease
  limbs: Partial<Record<LimbSide, BodyRelease>>
}

export interface BodyState {
  body: AvatarBody
  releases: BodyReleases
}

export interface BodyStep {
  state: BodyState
  move: BodyMove
}

export function startBody(mood: AvatarMood): BodyState {
  return { body: initialBody(mood), releases: { limbs: {} } }
}

export function describeInitialBody(body: AvatarBody): string {
  return `At the start: face ${FACE_LABELS[body.face]}; eyes ${body.eyes}; ${GAZE_LABELS[body.gaze]}; ${HANDS_LABELS[body.hands]}.`
}

const ARMS: readonly LimbSide[] = ['left_arm', 'right_arm']

function without<T>(
  limbs: Partial<Record<LimbSide, T>>,
  sides: readonly LimbSide[],
): Partial<Record<LimbSide, T>> {
  return Object.fromEntries(
    Object.entries(limbs).filter(([side]) => !sides.includes(side as LimbSide)),
  ) as Partial<Record<LimbSide, T>>
}

const OTHER_LEG: Partial<Record<LimbSide, LimbSide>> = {
  left_leg: 'right_leg',
  right_leg: 'left_leg',
}

function momentSeconds(seconds: number | undefined): number {
  if (typeof seconds !== 'number' || !Number.isFinite(seconds)) return BODY_MOMENT_SECONDS
  return Math.min(BODY_MOMENT_LIMITS.max, Math.max(BODY_MOMENT_LIMITS.min, seconds))
}

const TIMED_PARTS = ['face', 'gaze', 'hands', 'head_angle', 'torso'] as const

type TimedPart = (typeof TIMED_PARTS)[number]

export function arrivalMs(from: AvatarBody, to: AvatarBody): number {
  const travel = limbSteps(from.limbs, to.limbs, to.pace).reduce((sum, step) => sum + step.ms, 0)
  const widens = moveOrder(chooseFrame(from), chooseFrame(to)) === 'frame_first'
  return travel + (widens ? FRAME_MOTION.glideMs : 0)
}

export function moveBody(state: BodyState, command: BodyCommand, now: number): BodyStep {
  const hold = command.hold === true
  const body = state.body
  const next: AvatarBody = {
    ...body,
    limbs: { ...body.limbs },
    pace: command.pace ?? 'normal',
  }
  const releases: BodyReleases = {
    ...state.releases,
    limbs: { ...state.releases.limbs },
  }
  const timed: TimedPart[] = []
  const timedLimbs: LimbSide[] = []
  const moment: Omit<BodyMoment, 'seconds'> = {}
  const notes: string[] = []

  const rest = (sides: readonly LimbSide[]) => {
    next.limbs = without(next.limbs, sides)
    releases.limbs = without(releases.limbs, sides)
  }

  if (command.mood) next.mood = command.mood
  if (command.eyes) next.eyes = command.eyes

  if (command.face) {
    delete releases.face
    if (HOLDABLE_FACES.includes(command.face)) {
      next.face = command.face
      if (command.face !== 'relaxed' && !hold) timed.push('face')
    } else {
      next.face = 'relaxed'
      moment.face = command.face
    }
  }

  if (command.gaze) {
    delete releases.gaze
    next.gaze = command.gaze
    if (command.gaze !== 'student' && !hold) timed.push('gaze')
  }

  if (command.hands) {
    delete releases.hands
    next.hands = command.hands
    if (command.hands === 'rest') rest(ARMS)
    else if (!hold || !HOLDABLE_HANDS.includes(command.hands)) timed.push('hands')
  }

  if (command.head) moment.head = command.head

  if (command.head_angle) {
    const limited = limitHeadAngle(command.head_angle)
    notes.push(...limited.notes)
    delete releases.head_angle
    next.head_angle = limited.angles
    if (limited.angles && !hold) timed.push('head_angle')
  }

  if (command.torso) {
    const limited = limitTorso(command.torso)
    notes.push(...limited.notes)
    delete releases.torso
    next.torso = limited.angles
    if (limited.angles && !hold) timed.push('torso')
  }

  if (command.limbs) {
    const resolved = resolveLimbs(command.limbs)
    notes.push(...resolved.notes)
    rest(resolved.rested)
    for (const [side, pose] of Object.entries(resolved.poses) as [
      LimbSide,
      LimbPoses[LimbSide],
    ][]) {
      const other = OTHER_LEG[side]
      if (other && next.limbs[other]) {
        rest([other])
        notes.push(`You put your ${other.replace('_', ' ')} down to stand on it.`)
      }
      next.limbs[side] = pose
      releases.limbs = without(releases.limbs, [side])
      if (!hold) timedLimbs.push(side)
    }
    if (!command.hands && ARMS.some((arm) => resolved.poses[arm])) {
      next.hands = 'rest'
      delete releases.hands
    }
  }

  const seconds = momentSeconds(command.seconds)
  if (timed.length > 0 || timedLimbs.length > 0) {
    const release = {
      at: now + arrivalMs(body, next) + seconds * 1000,
      pace: next.pace,
    }
    for (const part of timed) releases[part] = release
    for (const side of timedLimbs) releases.limbs[side] = release
  }

  const move: BodyMove = {
    body: next,
    moment: Object.keys(moment).length > 0 ? { ...moment, seconds } : null,
  }
  if (notes.length > 0) move.notes = notes
  return { state: { body: next, releases }, move }
}

function due(release: BodyRelease | undefined, now: number): release is BodyRelease {
  return release !== undefined && release.at <= now
}

function slowest(paces: readonly BodyPace[]): BodyPace {
  return paces.reduce<BodyPace>(
    (most, pace) => (BODY_PACE_ORDER.indexOf(pace) > BODY_PACE_ORDER.indexOf(most) ? pace : most),
    'quick',
  )
}

export function releaseBody(state: BodyState, now: number): BodyStep | null {
  const next: AvatarBody = { ...state.body, limbs: { ...state.body.limbs } }
  const releases: BodyReleases = {
    ...state.releases,
    limbs: { ...state.releases.limbs },
  }
  const paces: BodyPace[] = []
  if (due(releases.face, now)) {
    paces.push(releases.face.pace)
    next.face = 'relaxed'
    delete releases.face
  }
  if (due(releases.gaze, now)) {
    paces.push(releases.gaze.pace)
    next.gaze = 'student'
    delete releases.gaze
  }
  if (due(releases.hands, now)) {
    paces.push(releases.hands.pace)
    next.hands = 'rest'
    delete releases.hands
  }
  if (due(releases.head_angle, now)) {
    paces.push(releases.head_angle.pace)
    next.head_angle = null
    delete releases.head_angle
  }
  if (due(releases.torso, now)) {
    paces.push(releases.torso.pace)
    next.torso = null
    delete releases.torso
  }
  for (const side of LIMB_SIDES) {
    const release = releases.limbs[side]
    if (!due(release, now)) continue
    paces.push(release.pace)
    next.limbs = without(next.limbs, [side])
    releases.limbs = without(releases.limbs, [side])
  }
  if (paces.length === 0) return null
  next.pace = slowest(paces)
  return {
    state: { body: next, releases },
    move: { body: next, moment: null },
  }
}

export function nextRelease(state: BodyState): number | null {
  const { limbs, ...parts } = state.releases
  const times = [...Object.values(parts), ...Object.values(limbs)].map((release) => release.at)
  return times.length > 0 ? Math.min(...times) : null
}

function momentParts(moment: BodyMoment): string[] {
  const parts: string[] = []
  if (moment.face) parts.push(FACE_LABELS[moment.face])
  if (moment.head) parts.push(HEAD_LABELS[moment.head])
  return parts
}

const RELEASE_LABELS: Record<TimedPart, string> = {
  face: 'relax your face',
  gaze: 'look back at the student',
  hands: 'rest your hands',
  head_angle: 'straighten your head',
  torso: 'straighten up',
}

function releaseParts(releases: BodyReleases, at: number): string[] {
  const parts = TIMED_PARTS.filter((part) => releases[part]?.at === at).map(
    (part) => RELEASE_LABELS[part],
  )
  for (const { pair, sides } of LIMB_PAIRS) {
    const lowered = sides.filter((side) => releases.limbs[side]?.at === at)
    if (lowered.length === sides.length) parts.push(`lower ${pair}`)
    else for (const side of lowered) parts.push(`lower your ${LIMB_LABELS[side]}`)
  }
  return parts
}

function describeReleases(releases: BodyReleases, now: number): string[] {
  const { limbs, ...rest } = releases
  const times = [...new Set([...Object.values(rest), ...Object.values(limbs)].map((r) => r.at))]
  return times
    .sort((a, b) => a - b)
    .map((at) => {
      const seconds = Math.max(1, Math.round((at - now) / 1000))
      return `In about ${seconds} seconds you ${releaseParts(releases, at).join(', ')} on your own, unless you move again first.`
    })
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

export function describeBody(step: BodyStep, now: number): string {
  const { body, releases } = step.state
  const { moment, notes = [] } = step.move
  const limbs = describeLimbs(body.limbs)
  const armsPosed = ARMS.some((arm) => body.limbs[arm])
  const current = [
    `mood ${body.mood}`,
    `face ${FACE_LABELS[body.face]}`,
    `eyes ${body.eyes}`,
    GAZE_LABELS[body.gaze],
    ...describePosture(body),
    ...(body.hands === 'rest' && armsPosed ? [] : [HANDS_LABELS[body.hands]]),
    ...limbs,
  ].join('; ')
  const sentences = [`Done. Your body now: ${current}.`]
  if (moment) {
    const states = momentParts(moment)
    if (states.length > 0)
      sentences.push(`For about ${moment.seconds} seconds you are also ${states.join(', ')}.`)
  }
  sentences.push(...describeReleases(releases, now), ...notes)
  return sentences.join(' ')
}
