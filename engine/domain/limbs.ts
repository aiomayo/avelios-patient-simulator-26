import {
  BODY_PACE_FACTORS,
  CURL_LEVELS,
  HAND_CURLS,
  LIMB_DIRECTION_DEGREES,
  LIMB_DIRECTION_LABELS,
  LIMB_FRAME_PARTS,
  LIMB_HAND_LABELS,
  LIMB_JOINT_LABELS,
  LIMB_KINDS,
  LIMB_LABELS,
  LIMB_LIMITS,
  LIMB_MOTION,
  LIMB_PAIRS,
  LIMB_PALM_LABELS,
  WRIST_LIMITS,
  type FramePart,
  type LimbKind,
} from '../config/avatar'
import type { Range } from '../schemas/range'
import {
  FINGER_NAMES,
  LIMB_SIDES,
  type BodyPace,
  type FingerCurls,
  type FingerName,
  type LimbCommand,
  type LimbDirection,
  type LimbPalm,
  type LimbPose,
  type LimbPoses,
  type LimbSide,
} from '../schemas/avatar'
import type { Vec3 } from './framing'

export interface LimbEntry {
  side: LimbSide
  command: LimbCommand
}

export interface LimitedLimb {
  pose: LimbPose | null
  notes: string[]
}

export interface ResolvedLimbs {
  poses: LimbPoses
  rested: LimbSide[]
  notes: string[]
}

export type LimbEase = 'in' | 'out' | 'in_out'

export interface LimbStep {
  limbs: LimbPoses
  ms: number
  ease: LimbEase
}

export interface HandCurls {
  curls: Record<FingerName, number>
  spread: number
  thumbUp: boolean
}

export interface LimbDirections {
  upper: Vec3
  lower: Vec3
  hinge: Vec3
  palm: Vec3 | null
}

const PAIRED: Record<LimbCommand['limb'], readonly LimbSide[]> = {
  left_arm: ['left_arm'],
  right_arm: ['right_arm'],
  both_arms: ['left_arm', 'right_arm'],
  left_leg: ['left_leg'],
  right_leg: ['right_leg'],
  both_legs: ['left_leg', 'right_leg'],
}

const DEGREE = Math.PI / 180
const UP: Vec3 = { x: 0, y: 1, z: 0 }
const DOWN: Vec3 = { x: 0, y: -1, z: 0 }
const FORWARD: Vec3 = { x: 0, y: 0, z: 1 }

function scale(v: Vec3, s: number): Vec3 {
  return { x: v.x * s, y: v.y * s, z: v.z * s }
}

function add(a: Vec3, b: Vec3): Vec3 {
  return { x: a.x + b.x, y: a.y + b.y, z: a.z + b.z }
}

function dot(a: Vec3, b: Vec3): number {
  return a.x * b.x + a.y * b.y + a.z * b.z
}

function cross(a: Vec3, b: Vec3): Vec3 {
  return { x: a.y * b.z - a.z * b.y, y: a.z * b.x - a.x * b.z, z: a.x * b.y - a.y * b.x }
}

function normalize(v: Vec3): Vec3 {
  const length = Math.hypot(v.x, v.y, v.z)
  return length > 0 ? scale(v, 1 / length) : v
}

function rotate(v: Vec3, axis: Vec3, angle: number): Vec3 {
  const cos = Math.cos(angle)
  const sin = Math.sin(angle)
  return add(add(scale(v, cos), scale(cross(axis, v), sin)), scale(axis, dot(axis, v) * (1 - cos)))
}

function outward(side: LimbSide): Vec3 {
  return { x: side.startsWith('left') ? 1 : -1, y: 0, z: 0 }
}

const PALM_TARGETS: Record<LimbPalm, (side: LimbSide) => Vec3> = {
  down: () => DOWN,
  up: () => UP,
  inward: (side) => scale(outward(side), -1),
  forward: () => FORWARD,
}

const PALM_MIN_ACROSS = 0.3

function palmToward(side: LimbSide, palm: LimbPalm | undefined, lower: Vec3): Vec3 | null {
  if (!palm) return null
  const target = PALM_TARGETS[palm](side)
  const across = add(target, scale(lower, -dot(target, lower)))
  return Math.hypot(across.x, across.y, across.z) < PALM_MIN_ACROSS ? null : normalize(across)
}

function inward(side: LimbSide): number {
  return side.startsWith('left') ? -1 : 1
}

export function limbDirections(side: LimbSide, pose: LimbPose): LimbDirections {
  const heading = pose.heading * DEGREE
  const toward = add(scale(FORWARD, Math.cos(heading)), scale(outward(side), Math.sin(heading)))
  const swing = normalize(cross(DOWN, toward))
  const raise = pose.raise * DEGREE
  const upper = normalize(rotate(DOWN, swing, raise))
  const hinge0: Vec3 = { x: LIMB_KINDS[side] === 'arm' ? -1 : 1, y: 0, z: 0 }
  const lifted = normalize(rotate(hinge0, swing, raise))
  const turn = inward(side) * (pose.rotation ?? 0) * DEGREE
  const hinge = turn === 0 ? lifted : normalize(rotate(lifted, upper, turn))
  const lower = normalize(rotate(upper, hinge, pose.bend * DEGREE))
  return { upper, lower, hinge, palm: palmToward(side, pose.palm, lower) }
}

export function expandLimbs(commands: readonly LimbCommand[]): LimbEntry[] {
  const entries: LimbEntry[] = []
  for (const command of commands) {
    for (const side of PAIRED[command.limb]) {
      const at = entries.findIndex((entry) => entry.side === side)
      if (at >= 0) entries[at] = { side, command }
      else entries.push({ side, command })
    }
  }
  return entries
}

function degrees(value: number | undefined): number {
  return typeof value === 'number' && Number.isFinite(value) ? Math.max(0, value) : 0
}

function finite(value: number | undefined): number | undefined {
  return typeof value === 'number' && Number.isFinite(value) ? value : undefined
}

function within(value: number, range: Range): number {
  return Math.min(range.max, Math.max(range.min, value))
}

function percent(value: number | undefined): number | undefined {
  const number = finite(value)
  return number === undefined ? undefined : Math.round(within(number, { min: 0, max: 100 }))
}

export function raiseLimit(kind: LimbKind, heading: number): number {
  const anchors = LIMB_LIMITS[kind].raise
  const first = anchors[0]
  const last = anchors.at(-1)
  if (!first || !last) return 0
  if (heading <= first[0]) return first[1]
  if (heading >= last[0]) return last[1]
  for (let i = 1; i < anchors.length; i++) {
    const [toHeading, toRaise] = anchors[i] ?? last
    const [fromHeading, fromRaise] = anchors[i - 1] ?? first
    if (heading <= toHeading) {
      const share = (heading - fromHeading) / (toHeading - fromHeading)
      return Math.round(fromRaise + (toRaise - fromRaise) * share)
    }
  }
  return last[1]
}

export function directionLabel(heading: number): string {
  const named = (Object.entries(LIMB_DIRECTION_DEGREES) as [LimbDirection, number][]).find(
    ([, value]) => value === heading,
  )
  if (named) return LIMB_DIRECTION_LABELS[named[0]]
  const rounded = Math.round(heading)
  if (rounded < 0) return `at ${-rounded}° across your body`
  return `at ${rounded}° out from the front`
}

function headingOf(kind: LimbKind, command: LimbCommand, notes: string[], label: string): number {
  const exact = finite(command.heading)
  if (exact === undefined) return LIMB_DIRECTION_DEGREES[command.direction ?? 'front']
  const range = LIMB_LIMITS[kind].heading
  const heading = Math.round(within(exact, range))
  if (heading !== Math.round(exact)) {
    notes.push(`Your ${label} only goes ${directionLabel(heading)}, so it stopped there.`)
  }
  return heading
}

function clampNote(
  value: number | undefined,
  range: Range,
  notes: string[],
  part: string,
): number | undefined {
  const number = finite(value)
  if (number === undefined) return undefined
  const clamped = Math.round(within(number, range))
  if (clamped !== Math.round(number)) {
    notes.push(`Your ${part} only goes to ${clamped}°, so it stopped there.`)
  }
  return clamped === 0 ? undefined : clamped
}

function fingerCurls(fingers: LimbCommand['fingers']): FingerCurls | undefined {
  if (!fingers) return undefined
  const curls: FingerCurls = {}
  for (const finger of FINGER_NAMES) {
    const curl = percent(fingers[finger])
    if (curl !== undefined) curls[finger] = curl
  }
  return Object.keys(curls).length > 0 ? curls : undefined
}

export function limitLimb(side: LimbSide, command: LimbCommand): LimitedLimb {
  const kind = LIMB_KINDS[side]
  const limit = LIMB_LIMITS[kind]
  const label = LIMB_LABELS[side]
  const owner = side.split('_')[0]
  const notes: string[] = []
  const heading = headingOf(kind, command, notes, label)
  const maxRaise = raiseLimit(kind, heading)
  let raise = degrees(command.raise)
  let bend = degrees(command.bend)
  if (raise > maxRaise) {
    raise = maxRaise
    notes.push(`Your ${label} only goes ${raise}° ${directionLabel(heading)}, so it stopped there.`)
  }
  if (bend > limit.bend) {
    bend = limit.bend
    const joint = `${owner} ${LIMB_JOINT_LABELS[kind].one}`
    notes.push(`Your ${joint} only bends ${bend}°, so it stopped there.`)
  }
  const rotation = clampNote(command.rotation, limit.rotation, notes, `${label} rotation`)
  const pose: LimbPose = { raise, heading, bend }
  if (rotation !== undefined) pose.rotation = rotation
  if (kind === 'arm') {
    const wrist = clampNote(command.wrist, WRIST_LIMITS, notes, `${owner} wrist`)
    const fingers = fingerCurls(command.fingers)
    const spread = percent(command.spread)
    const shrug = percent(command.shrug)
    if (wrist !== undefined) pose.wrist = wrist
    if (command.hand) pose.hand = command.hand
    if (command.palm) pose.palm = command.palm
    if (fingers) pose.fingers = fingers
    if (spread) pose.spread = spread
    if (shrug) pose.shrug = shrug
  }
  const extras = Object.keys(pose).length > 3
  if (raise === 0 && bend === 0 && !extras) return { pose: null, notes }
  return { pose, notes }
}

export function handCurls(pose: LimbPose): HandCurls | null {
  if (!pose.fingers && !pose.spread) return null
  const base = HAND_CURLS[pose.hand ?? 'relaxed']
  return {
    curls: { ...base, ...pose.fingers },
    spread: pose.spread ?? 0,
    thumbUp: pose.hand === 'thumbs_up' && pose.fingers?.thumb === undefined,
  }
}

export function resolveLimbs(commands: readonly LimbCommand[]): ResolvedLimbs {
  const poses: LimbPoses = {}
  const rested: LimbSide[] = []
  const notes: string[] = []
  for (const { side, command } of expandLimbs(commands)) {
    const limited = limitLimb(side, command)
    notes.push(...limited.notes)
    if (!limited.pose) {
      rested.push(side)
      continue
    }
    const other = side === 'left_leg' ? 'right_leg' : side === 'right_leg' ? 'left_leg' : null
    if (other && poses[other]) {
      rested.push(side)
      notes.push(
        `You cannot lift both legs while standing, so you only lifted your ${LIMB_LABELS[other]}.`,
      )
      continue
    }
    poses[side] = limited.pose
  }
  return { poses, rested, notes }
}

function poseKey(pose: LimbPose): string {
  const fingers = pose.fingers ? FINGER_NAMES.map((finger) => pose.fingers?.[finger] ?? null) : null
  return JSON.stringify([
    pose.raise,
    pose.heading,
    pose.bend,
    pose.rotation ?? 0,
    pose.wrist ?? 0,
    pose.hand ?? null,
    pose.palm ?? null,
    fingers,
    pose.spread ?? 0,
    pose.shrug ?? 0,
  ])
}

function samePose(a: LimbPose, b: LimbPose): boolean {
  return poseKey(a) === poseKey(b)
}

function curlLabel(curl: number): string {
  return CURL_LEVELS.find((level) => curl < level.below)?.label ?? 'curled'
}

function listing(names: readonly string[]): string {
  if (names.length <= 1) return names.join('')
  return `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`
}

function describeFingers(hand: HandCurls, both: boolean): string[] {
  const groups = new Map<string, string[]>()
  for (const finger of FINGER_NAMES) {
    const label = finger === 'thumb' && hand.thumbUp ? 'up' : curlLabel(hand.curls[finger])
    groups.set(label, [...(groups.get(label) ?? []), finger])
  }
  const owner = both ? 'on both hands ' : ''
  const parts = [...groups].map(([label, fingers]) => `${owner}${listing(fingers)} ${label}`)
  if (hand.spread >= 30) parts.push(both ? 'fingers spread on both hands' : 'fingers spread')
  return parts
}

function describePose(label: string, side: LimbSide, pose: LimbPose, both: boolean): string {
  const kind = LIMB_KINDS[side]
  const count = both ? 'both' : 'one'
  const verb = kind === 'arm' ? 'raised' : 'lifted'
  const parts = [
    pose.raise > 0
      ? `${label} ${verb} ${Math.round(pose.raise)}° ${directionLabel(pose.heading)}`
      : `${label} down`,
  ]
  if (pose.bend > 0) parts.push(`${LIMB_JOINT_LABELS[kind][count]} bent ${Math.round(pose.bend)}°`)
  if (pose.rotation) {
    const segment = kind === 'arm' ? 'upper arm' : 'thigh'
    const way = pose.rotation > 0 ? 'outward' : 'inward'
    parts.push(`${both ? `${segment}s` : segment} turned ${Math.abs(pose.rotation)}° ${way}`)
  }
  if (pose.shrug) parts.push(`${both ? 'shoulders' : 'shoulder'} pulled up ${pose.shrug}%`)
  if (pose.palm) parts.push(LIMB_PALM_LABELS[pose.palm][count])
  if (pose.wrist) {
    const way = pose.wrist > 0 ? 'back' : 'towards the palm'
    parts.push(`${both ? 'wrists' : 'wrist'} bent ${Math.abs(pose.wrist)}° ${way}`)
  }
  const fingers = handCurls(pose)
  if (fingers) parts.push(...describeFingers(fingers, both))
  else {
    const hand = pose.hand ? LIMB_HAND_LABELS[pose.hand] : null
    if (hand) parts.push(hand[count])
  }
  return parts.join(', ')
}

export function describeLimbs(limbs: LimbPoses): string[] {
  const lines: string[] = []
  for (const { pair, sides } of LIMB_PAIRS) {
    const [first, second] = sides
    const a = limbs[first]
    const b = limbs[second]
    if (a && b && samePose(a, b)) {
      lines.push(describePose(pair, first, a, true))
      continue
    }
    if (a) lines.push(describePose(LIMB_LABELS[first], first, a, false))
    if (b) lines.push(describePose(LIMB_LABELS[second], second, b, false))
  }
  return lines
}

export function limbParts(limbs: LimbPoses): FramePart[] {
  return LIMB_SIDES.filter((side) => limbs[side]).map((side) => LIMB_FRAME_PARTS[side])
}

const REST: LimbPose = { raise: 0, heading: 0, bend: 0 }

function angle(a: Vec3, b: Vec3): number {
  return Math.acos(Math.min(1, Math.max(-1, dot(a, b)))) / DEGREE
}

export function limbSwing(side: LimbSide, from?: LimbPose, to?: LimbPose): number {
  const a = limbDirections(side, from ?? REST)
  const b = limbDirections(side, to ?? REST)
  return Math.max(angle(a.upper, b.upper), angle(a.lower, b.lower))
}

function travelMs(swing: number, pace: BodyPace): number {
  const factor = BODY_PACE_FACTORS[pace]
  const ms = LIMB_MOTION.startMs + swing * LIMB_MOTION.msPerDegree
  const bounded = Math.min(LIMB_MOTION.maxMs, Math.max(LIMB_MOTION.minMs, ms))
  return Math.round(bounded * factor)
}

function upperSwing(side: LimbSide, from?: LimbPose, to?: LimbPose): number {
  return angle(limbDirections(side, from ?? REST).upper, limbDirections(side, to ?? REST).upper)
}

function waypoint(from: LimbPose | undefined, to: LimbPose | undefined): LimbPose {
  const high = (to?.raise ?? 0) >= (from?.raise ?? 0) ? (to ?? REST) : (from ?? REST)
  const via: LimbPose = { raise: LIMB_MOTION.viaRaise, heading: high.heading, bend: high.bend }
  if (high.rotation) via.rotation = high.rotation
  const { hand, palm, wrist, fingers, spread, shrug } = to ?? high
  if (hand) via.hand = hand
  if (palm) via.palm = palm
  if (wrist) via.wrist = wrist
  if (fingers) via.fingers = fingers
  if (spread) via.spread = spread
  if (shrug) via.shrug = shrug
  return via
}

function widest(swings: number[]): number {
  return swings.reduce((most, swing) => Math.max(most, swing), 0)
}

export function limbSteps(from: LimbPoses, to: LimbPoses, pace: BodyPace = 'normal'): LimbStep[] {
  const via: LimbPoses = {}
  let turns = false
  for (const side of LIMB_SIDES) {
    const start = from[side]
    const end = to[side]
    if (upperSwing(side, start, end) > LIMB_MOTION.viaAbove) {
      via[side] = waypoint(start, end)
      turns = true
    } else if (end) via[side] = end
  }
  if (!turns) {
    const swing = widest(LIMB_SIDES.map((side) => limbSwing(side, from[side], to[side])))
    return [{ limbs: to, ms: travelMs(swing, pace), ease: 'in_out' }]
  }
  const first = LIMB_SIDES.map((side) => limbSwing(side, from[side], via[side]))
  const second = LIMB_SIDES.map((side) => limbSwing(side, via[side], to[side]))
  const total = travelMs(widest(first.map((swing, i) => swing + (second[i] ?? 0))), pace)
  const share = widest(first) / Math.max(1, widest(first) + widest(second))
  const lead = Math.round(total * share)
  return [
    { limbs: via, ms: lead, ease: 'in' },
    { limbs: to, ms: total - lead, ease: 'out' },
  ]
}

export function easeLimb(ease: LimbEase, alpha: number): number {
  const t = Math.min(1, Math.max(0, alpha))
  if (ease === 'in') return t * t
  if (ease === 'out') return 1 - (1 - t) * (1 - t)
  return t * t * t * (t * (6 * t - 15) + 10)
}
