import {
  LIMB_DIRECTION_DEGREES,
  LIMB_DIRECTION_LABELS,
  LIMB_FRAME_PARTS,
  LIMB_HAND_LABELS,
  LIMB_JOINT_LABELS,
  LIMB_KINDS,
  LIMB_LABELS,
  LIMB_LIMITS,
  LIMB_PAIRS,
  LIMB_PALM_LABELS,
  type FramePart,
} from '../config/avatar'
import {
  LIMB_SIDES,
  type LimbCommand,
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

export function limbDirections(side: LimbSide, pose: LimbPose): LimbDirections {
  const heading = LIMB_DIRECTION_DEGREES[pose.direction] * DEGREE
  const toward = add(scale(FORWARD, Math.cos(heading)), scale(outward(side), Math.sin(heading)))
  const swing = normalize(cross(DOWN, toward))
  const raise = pose.raise * DEGREE
  const upper = normalize(rotate(DOWN, swing, raise))
  const hinge0: Vec3 = { x: LIMB_KINDS[side] === 'arm' ? -1 : 1, y: 0, z: 0 }
  const hinge = normalize(rotate(hinge0, swing, raise))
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

export function limitLimb(side: LimbSide, command: LimbCommand): LimitedLimb {
  const kind = LIMB_KINDS[side]
  const limit = LIMB_LIMITS[kind]
  const direction = command.direction ?? 'front'
  const notes: string[] = []
  let raise = degrees(command.raise)
  let bend = degrees(command.bend)
  if (raise > limit.raise[direction]) {
    raise = limit.raise[direction]
    notes.push(
      `Your ${LIMB_LABELS[side]} only goes ${raise}° ${LIMB_DIRECTION_LABELS[direction]}, so it stopped there.`,
    )
  }
  if (bend > limit.bend) {
    bend = limit.bend
    const joint = `${side.split('_')[0]} ${LIMB_JOINT_LABELS[kind].one}`
    notes.push(`Your ${joint} only bends ${bend}°, so it stopped there.`)
  }
  const hand = kind === 'arm' ? command.hand : undefined
  const palm = kind === 'arm' ? command.palm : undefined
  if (raise === 0 && bend === 0 && !hand && !palm) return { pose: null, notes }
  const pose: LimbPose = { raise, direction, bend }
  if (hand) pose.hand = hand
  if (palm) pose.palm = palm
  return { pose, notes }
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

function samePose(a: LimbPose, b: LimbPose): boolean {
  return (
    a.raise === b.raise &&
    a.direction === b.direction &&
    a.bend === b.bend &&
    a.hand === b.hand &&
    a.palm === b.palm
  )
}

function describePose(label: string, side: LimbSide, pose: LimbPose, both: boolean): string {
  const kind = LIMB_KINDS[side]
  const count = both ? 'both' : 'one'
  const verb = kind === 'arm' ? 'raised' : 'lifted'
  const parts = [
    pose.raise > 0
      ? `${label} ${verb} ${Math.round(pose.raise)}° ${LIMB_DIRECTION_LABELS[pose.direction]}`
      : `${label} down`,
  ]
  if (pose.bend > 0) parts.push(`${LIMB_JOINT_LABELS[kind][count]} bent ${Math.round(pose.bend)}°`)
  if (pose.palm) parts.push(LIMB_PALM_LABELS[pose.palm][count])
  const hand = pose.hand ? LIMB_HAND_LABELS[pose.hand] : null
  if (hand) parts.push(hand[count])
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
