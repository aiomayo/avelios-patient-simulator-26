import {
  FRAME_FITS,
  FRAME_HANDS,
  FRAME_MOTION,
  FRAME_PART_BONES,
  HAND_IN_USE_DROP,
  type FramePart,
} from '../config/avatar'
import type { AvatarFrame } from '../schemas/avatar'

export interface Vec3 {
  x: number
  y: number
  z: number
}

export type BonePositions = Partial<Record<string, Vec3>>

export interface FramePoint extends Vec3 {
  radius: number
}

export interface FrameInsets {
  top: number
  right: number
  bottom: number
  left: number
}

export interface FrameView {
  fov: number
  aspect: number
  insets: FrameInsets
}

export interface FrameShot {
  frame: AvatarFrame
  parts: FramePart[]
}

export interface FrameTarget {
  shot: FrameShot
  pose: Vec3
  points: FramePoint[]
  pad: number
}

export type CameraMotion = 'rest' | 'catch_up' | 'glide'

export interface CameraGlide {
  pose: Vec3
  velocity: Vec3
  aim: Vec3
  shot: FrameShot
  motion: CameraMotion
  calmMs: number
}

export const NO_INSETS: FrameInsets = { top: 0, right: 0, bottom: 0, left: 0 }

interface Bounds {
  xMin: number
  xMax: number
  yMin: number
  yMax: number
}

interface Axis {
  key: 'x' | 'y'
  scale: number
  min: number
  max: number
}

function safeInsets(insets: FrameInsets): FrameInsets {
  const width = 1 - insets.left - insets.right
  const height = 1 - insets.top - insets.bottom
  return width > 0.2 && height > 0.2 ? insets : NO_INSETS
}

function bounds(insets: FrameInsets, pad: number): Bounds {
  const safe = safeInsets(insets)
  const width = 1 - safe.left - safe.right
  const height = 1 - safe.top - safe.bottom
  return {
    xMin: 2 * (safe.left + pad * width) - 1,
    xMax: 1 - 2 * (safe.right + pad * width),
    yMin: 2 * (safe.bottom + pad * height) - 1,
    yMax: 1 - 2 * (safe.top + pad * height),
  }
}

function axes(view: FrameView, pad: number): [Axis, Axis] {
  const t = Math.tan((view.fov * Math.PI) / 360)
  const b = bounds(view.insets, pad)
  return [
    { key: 'x', scale: t * view.aspect, min: b.xMin, max: b.xMax },
    { key: 'y', scale: t, min: b.yMin, max: b.yMax },
  ]
}

function clamp(value: number, low: number, high: number) {
  return low > high ? (low + high) / 2 : Math.min(high, Math.max(low, value))
}

function mean(values: number[]) {
  return values.reduce((sum, value) => sum + value, 0) / values.length
}

export function framedParts(
  frame: AvatarFrame,
  bones: BonePositions,
  posed: readonly FramePart[] = [],
): FramePart[] {
  const fit = FRAME_FITS[frame]
  const parts = [...fit.parts]
  if (fit.hands) {
    for (const { part, arm, hand, elbow } of FRAME_HANDS) {
      if (posed.includes(arm)) continue
      const wrist = bones[hand]
      const joint = bones[elbow]
      if (wrist && joint && wrist.y > joint.y - HAND_IN_USE_DROP) parts.push(part)
    }
  }
  for (const part of posed) if (!parts.includes(part)) parts.push(part)
  return parts
}

export function framePoints(parts: readonly FramePart[], bones: BonePositions): FramePoint[] {
  return parts.flatMap((part) =>
    FRAME_PART_BONES[part].flatMap(({ bone, radius }) => {
      const at = bones[bone]
      return at ? [{ ...at, radius }] : []
    }),
  )
}

export function fitCamera(
  points: readonly FramePoint[],
  view: FrameView,
  pad: number,
  centerX?: number,
): Vec3 | null {
  if (points.length === 0 || !(view.aspect > 0) || !(view.fov > 0 && view.fov < 180)) return null
  let z: number = FRAME_MOTION.nearest
  for (const point of points) z = Math.max(z, point.z + FRAME_MOTION.nearest)
  const [x, y] = axes(view, pad)
  for (const { key, scale, min, max } of [x, y]) {
    for (const high of points) {
      for (const low of points) {
        const spread = high[key] + high.radius - (low[key] - low.radius)
        const depth = scale * (max * high.z - min * low.z)
        z = Math.max(z, (spread + depth) / (scale * (max - min)))
      }
    }
  }
  z = Math.min(z, FRAME_MOTION.farthest)
  const interval = ({ key, scale, min, max }: Axis) => {
    let low = Number.NEGATIVE_INFINITY
    let high = Number.POSITIVE_INFINITY
    for (const point of points) {
      const depth = z - point.z
      low = Math.max(low, point[key] + point.radius - max * scale * depth)
      high = Math.min(high, point[key] - point.radius - min * scale * depth)
    }
    return { low, high }
  }
  const across = interval(x)
  const up = interval(y)
  return {
    x: clamp(centerX ?? (across.low + across.high) / 2, across.low, across.high),
    y: clamp((up.low + up.high) / 2, up.low, up.high),
    z,
  }
}

export function keepsInView(
  pose: Vec3,
  points: readonly FramePoint[],
  view: FrameView,
  pad = 0,
): boolean {
  const both = axes(view, pad)
  return points.every((point) => {
    const depth = pose.z - point.z
    if (depth <= 0) return false
    return both.every(({ key, scale, min, max }) => {
      const top = (point[key] + point.radius - pose[key]) / (scale * depth)
      const bottom = (point[key] - point.radius - pose[key]) / (scale * depth)
      return top <= max + 1e-6 && bottom >= min - 1e-6
    })
  })
}

export function frameTarget(
  frame: AvatarFrame,
  bones: BonePositions,
  view: FrameView,
  posed: readonly FramePart[] = [],
): FrameTarget | null {
  const parts = framedParts(frame, bones, posed)
  const points = framePoints(parts, bones)
  const head = framePoints(['head'], bones)
  const { pad } = FRAME_FITS[frame]
  const centerX = head.length > 0 ? mean(head.map((point) => point.x)) : undefined
  const pose = fitCamera(points, view, pad, centerX)
  return pose ? { shot: { frame, parts }, pose, points, pad } : null
}

export function sameShot(a: FrameShot | null, b: FrameShot): boolean {
  return (
    a !== null &&
    a.frame === b.frame &&
    a.parts.length === b.parts.length &&
    a.parts.every((part, index) => part === b.parts[index])
  )
}

const STILL: Vec3 = { x: 0, y: 0, z: 0 }

function within(a: Vec3, b: Vec3, view: FrameView, shift: number, zoom: number) {
  const height = 2 * Math.tan((view.fov * Math.PI) / 360) * b.z
  return (
    Math.abs(a.z - b.z) <= zoom * b.z &&
    Math.abs(a.x - b.x) <= shift * height * view.aspect &&
    Math.abs(a.y - b.y) <= shift * height
  )
}

export function onShot(glide: CameraGlide, target: FrameTarget, view: FrameView): boolean {
  return within(glide.pose, target.pose, view, FRAME_MOTION.driftShift, FRAME_MOTION.driftZoom)
}

function approach(from: Vec3, to: Vec3, share: number): Vec3 {
  return {
    x: from.x + (to.x - from.x) * share,
    y: from.y + (to.y - from.y) * share,
    z: from.z + (to.z - from.z) * share,
  }
}

function spring(from: Vec3, velocity: Vec3, to: Vec3, ms: number, dt: number): [Vec3, Vec3] {
  const omega = 2 / ms
  const x = omega * dt
  const decay = 1 / (1 + x + 0.48 * x * x + 0.235 * x * x * x)
  const pose = { ...STILL }
  const speed = { ...STILL }
  for (const key of ['x', 'y', 'z'] as const) {
    const change = from[key] - to[key]
    const push = (velocity[key] + omega * change) * dt
    pose[key] = to[key] + (change + push) * decay
    speed[key] = (velocity[key] - omega * push) * decay
  }
  return [pose, speed]
}

export function stepCamera(
  glide: CameraGlide | null,
  target: FrameTarget,
  view: FrameView,
  dt: number,
  instant = false,
  planned = false,
): CameraGlide {
  if (!glide) {
    return {
      pose: target.pose,
      velocity: STILL,
      aim: target.pose,
      shot: target.shot,
      motion: 'rest',
      calmMs: 0,
    }
  }
  const elapsed = Math.max(0, dt)
  const urgent = !keepsInView(glide.pose, target.points, view, target.pad * FRAME_MOTION.edge)
  const reshot = !sameShot(glide.shot, target.shot)
  const aim =
    urgent || instant
      ? target.pose
      : approach(glide.aim, target.pose, 1 - Math.exp(-elapsed / FRAME_MOTION.aimMs))
  const calmMs = urgent || reshot ? 0 : glide.calmMs + elapsed
  const kept = { aim, shot: target.shot, calmMs }
  let motion: CameraMotion = glide.motion
  if (urgent) motion = planned ? 'glide' : 'catch_up'
  else if (
    motion === 'rest' &&
    calmMs >= FRAME_MOTION.holdMs &&
    !within(glide.pose, aim, view, FRAME_MOTION.driftShift, FRAME_MOTION.driftZoom)
  )
    motion = 'glide'
  if (motion === 'rest') return { ...kept, pose: glide.pose, velocity: STILL, motion }
  if (instant) return { ...kept, pose: aim, velocity: STILL, motion: 'rest' }
  const ms = motion === 'catch_up' ? FRAME_MOTION.catchUpMs : FRAME_MOTION.glideMs
  const [pose, velocity] = spring(glide.pose, glide.velocity, aim, ms, elapsed)
  if (within(pose, aim, view, FRAME_MOTION.settleShift, FRAME_MOTION.settleZoom))
    return { ...kept, pose, velocity: STILL, motion: 'rest' }
  return { ...kept, pose, velocity, motion }
}
