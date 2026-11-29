import {
  BODY_ROTATE_SPINE,
  HEAD_ANGLE_LABELS,
  HEAD_ANGLE_LIMITS,
  TORSO_LABELS,
  TORSO_LIMITS,
  type AngleLabel,
} from '../config/avatar'
import type { Range } from '../schemas/range'
import type { AvatarBody, HeadAngle, Torso } from '../schemas/avatar'

export const POSTURE_CONTROLS = [
  'headRotateX',
  'headRotateY',
  'headRotateZ',
  'bodyRotateX',
  'bodyRotateY',
  'bodyRotateZ',
] as const

export type PostureControl = (typeof POSTURE_CONTROLS)[number]

export type PostureControls = Partial<Record<PostureControl, number>>

export interface LimitedAngles<T> {
  angles: T | null
  notes: string[]
}

export interface HeadOffset {
  x: number
  y: number
}

const DEGREE = Math.PI / 180

function limitAngles<K extends string>(
  command: Partial<Record<K, number>> | undefined,
  limits: Record<K, Range>,
  labels: Record<K, AngleLabel>,
  part: string,
): LimitedAngles<Partial<Record<K, number>>> {
  const notes: string[] = []
  if (!command) return { angles: null, notes }
  const angles: Partial<Record<K, number>> = {}
  for (const key of Object.keys(limits) as K[]) {
    const value = command[key]
    if (typeof value !== 'number' || !Number.isFinite(value)) continue
    const { min, max } = limits[key]
    const clamped = Math.round(Math.min(max, Math.max(min, value)))
    if (clamped !== Math.round(value)) {
      notes.push(`Your ${part} stopped ${angleText(labels[key], clamped)}, as far as it goes.`)
    }
    if (clamped !== 0) angles[key] = clamped
  }
  return { angles: Object.keys(angles).length > 0 ? angles : null, notes }
}

function angleText(label: AngleLabel, value: number): string {
  return `${label.verb} ${Math.abs(value)}° ${value > 0 ? label.plus : label.minus}`
}

export function limitHeadAngle(command: HeadAngle | undefined): LimitedAngles<HeadAngle> {
  return limitAngles(command, HEAD_ANGLE_LIMITS, HEAD_ANGLE_LABELS, 'head')
}

export function limitTorso(command: Torso | undefined): LimitedAngles<Torso> {
  return limitAngles(command, TORSO_LIMITS, TORSO_LABELS, 'upper body')
}

function unit(value: number): number {
  return Math.min(1, Math.max(-1, value))
}

export function postureControls(
  body: Pick<AvatarBody, 'head_angle' | 'torso'>,
  gaze: HeadOffset = { x: 0, y: 0 },
): PostureControls {
  const { head_angle: head, torso } = body
  if (!head && !torso) return {}
  const lean = (torso?.lean ?? 0) * DEGREE
  const twist = (torso?.twist ?? 0) * DEGREE
  const side = -(torso?.side ?? 0) * DEGREE
  const bodyX = torso ? unit(lean / BODY_ROTATE_SPINE.x) : 0
  const bodyY = torso ? unit(twist / BODY_ROTATE_SPINE.y) : 0
  const bodyZ = torso ? unit(side / BODY_ROTATE_SPINE.z) : 0
  const bow = head ? (head.bow ?? 0) * DEGREE : gaze.x
  const turn = head ? (head.turn ?? 0) * DEGREE : gaze.y
  const tilt = -(head?.tilt ?? 0) * DEGREE
  const controls: PostureControls = {
    headRotateX: unit(bow - bodyX * BODY_ROTATE_SPINE.x - bodyX),
    headRotateY: unit(turn - bodyY * BODY_ROTATE_SPINE.y - bodyY),
    headRotateZ: unit(tilt - bodyZ * BODY_ROTATE_SPINE.z - bodyZ),
  }
  if (torso) Object.assign(controls, { bodyRotateX: bodyX, bodyRotateY: bodyY, bodyRotateZ: bodyZ })
  return controls
}

function describeAngles<K extends string>(
  angles: Partial<Record<K, number>> | null,
  labels: Record<K, AngleLabel>,
): string[] {
  if (!angles) return []
  return (Object.keys(labels) as K[]).flatMap((key) => {
    const value = angles[key]
    return value ? [angleText(labels[key], value)] : []
  })
}

export function describePosture(body: Pick<AvatarBody, 'head_angle' | 'torso'>): string[] {
  const head = describeAngles(body.head_angle, HEAD_ANGLE_LABELS)
  const torso = describeAngles(body.torso, TORSO_LABELS)
  const lines: string[] = []
  if (head.length > 0) lines.push(`head ${head.join(', ')}`)
  if (torso.length > 0) lines.push(`upper body ${torso.join(', ')}`)
  return lines
}
