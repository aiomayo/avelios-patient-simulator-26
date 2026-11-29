import { CAMERA_DEFAULTS, SELF_VIEW } from '../config/camera'
import { SelfViewDockSchema, type SelfViewDock, type SelfViewEdge } from '../schemas/camera'
import type { Point } from './avatar'
import { clamp } from './clamp'

export interface Timed {
  at: number
}

export interface SpeechWindow {
  start: number
  end: number | null
}

export interface SnapshotLimits {
  maxPhotos: number
  freshMs: number
}

export interface SnapshotEncoding {
  width: number
  quality: number
}

const JUST_NOW_MS = 750

export const CAMERA_OFF_RESULT =
  "You see nothing, the student's camera is off. If you need to see them, ask them to turn on their camera."

export const SNAPSHOT_EXPIRED_NOTE = 'These photos are no longer shown to you.'

export function nextSpeechWindow(
  current: SpeechWindow | null,
  state: 'speaking' | 'listening' | 'away',
  at: number,
): SpeechWindow | null {
  if (state === 'speaking') return { start: at, end: null }
  if (current && current.end === null) return { ...current, end: Math.max(current.start, at) }
  return current
}

export function shouldSample(lastAt: number | null, now: number, intervalMs: number): boolean {
  return lastAt === null || now - lastAt >= intervalMs
}

export function trimFrames<T extends Timed>(frames: readonly T[], now: number, windowMs: number) {
  return frames.filter((frame) => now - frame.at <= windowMs)
}

function nearest<T extends Timed>(frames: readonly T[], target: number): T | undefined {
  let best: T | undefined
  for (const frame of frames) {
    if (!best || Math.abs(frame.at - target) < Math.abs(best.at - target)) best = frame
  }
  return best
}

export function pickSnapshotFrames<T extends Timed>(
  frames: readonly T[],
  speech: SpeechWindow | null,
  now: number,
  limits: SnapshotLimits,
): T[] {
  const newest = frames.at(-1)
  if (!newest || now - newest.at > limits.freshMs || limits.maxPhotos < 1) return []
  const candidates: (T | undefined)[] = [newest]
  const end = speech?.end ?? now
  if (speech && end >= (frames[0] ?? newest).at) {
    candidates.push(nearest(frames, speech.start), nearest(frames, (speech.start + end) / 2))
  }
  const picked: T[] = []
  for (const frame of candidates) {
    if (frame && !picked.includes(frame) && picked.length < limits.maxPhotos) picked.push(frame)
  }
  return picked.sort((a, b) => a.at - b.at)
}

export function snapshotEncoding(index: number, count: number): SnapshotEncoding {
  return index === count - 1
    ? { width: CAMERA_DEFAULTS.detailWidth, quality: CAMERA_DEFAULTS.detailQuality }
    : { width: CAMERA_DEFAULTS.maxWidth, quality: CAMERA_DEFAULTS.jpegQuality }
}

function spokeAt(at: number, speech: SpeechWindow | null, now: number): boolean {
  return speech !== null && at >= speech.start && at <= (speech.end ?? now)
}

function describeWhen(at: number, speech: SpeechWindow | null, now: number): string {
  const age = now - at
  const when = age < JUST_NOW_MS ? 'just now' : `${(age / 1000).toFixed(1)} s ago`
  return spokeAt(at, speech, now) ? `${when}, while the student was speaking` : when
}

export function describeSnapshot(
  picks: readonly Timed[],
  speech: SpeechWindow | null,
  now: number,
): string {
  if (picks.length === 0) return CAMERA_OFF_RESULT
  const lines = picks.map(
    (pick, index) => `Photo ${index + 1}: ${describeWhen(pick.at, speech, now)}.`,
  )
  const count = picks.length === 1 ? 'One photo' : `${picks.length} photos`
  return [`${count} of the student from their webcam, oldest first.`, ...lines].join(' ')
}

export function keptSnapshotCalls(callIds: readonly string[], keep: number): Set<string> {
  return new Set(keep > 0 ? callIds.slice(-keep) : [])
}

export function selfViewLimit(viewportWidth: number): number {
  return Math.max(
    SELF_VIEW.minWidth,
    Math.min(SELF_VIEW.maxWidth, viewportWidth - SELF_VIEW.gutter),
  )
}

export function fitSelfView(width: number, viewportWidth: number): number {
  return Math.round(clamp(width, { min: SELF_VIEW.minWidth, max: selfViewLimit(viewportWidth) }))
}

export function resizeSelfView(
  width: number,
  dx: number,
  dy: number,
  viewportWidth: number,
): number {
  const byX = dx
  const byY = -dy * SELF_VIEW.aspect
  return fitSelfView(width + (Math.abs(byX) >= Math.abs(byY) ? byX : byY), viewportWidth)
}

export interface Viewport {
  width: number
  height: number
}

interface Bounds {
  minX: number
  maxX: number
  minY: number
  maxY: number
}

export function selfViewHeight(width: number): number {
  return width / SELF_VIEW.aspect
}

function selfViewBounds(width: number, viewport: Viewport): Bounds {
  const { insets } = SELF_VIEW
  const side = viewport.width >= SELF_VIEW.wideSideFrom ? insets.wideSide : insets.side
  const bottom = viewport.width >= SELF_VIEW.wideBottomFrom ? insets.wideBottom : insets.bottom
  return {
    minX: side,
    maxX: Math.max(side, viewport.width - side - width),
    minY: insets.top,
    maxY: Math.max(insets.top, viewport.height - bottom - selfViewHeight(width)),
  }
}

export function moveSelfView(point: Point, width: number, viewport: Viewport): Point {
  const bounds = selfViewBounds(width, viewport)
  return {
    x: Math.round(clamp(point.x, { min: bounds.minX, max: bounds.maxX })),
    y: Math.round(clamp(point.y, { min: bounds.minY, max: bounds.maxY })),
  }
}

export function placeSelfView(dock: SelfViewDock, width: number, viewport: Viewport): Point {
  const bounds = selfViewBounds(width, viewport)
  const x = bounds.minX + dock.along * (bounds.maxX - bounds.minX)
  const y = bounds.minY + dock.along * (bounds.maxY - bounds.minY)
  const corner: Record<SelfViewEdge, Point> = {
    left: { x: bounds.minX, y },
    right: { x: bounds.maxX, y },
    top: { x, y: bounds.minY },
    bottom: { x, y: bounds.maxY },
  }
  return { x: Math.round(corner[dock.edge].x), y: Math.round(corner[dock.edge].y) }
}

function share(value: number, min: number, max: number): number {
  return max > min ? (value - min) / (max - min) : 0
}

export function dockSelfView(point: Point, width: number, viewport: Viewport): SelfViewDock {
  const bounds = selfViewBounds(width, viewport)
  const { x, y } = moveSelfView(point, width, viewport)
  const gaps: [SelfViewEdge, number][] = [
    ['bottom', bounds.maxY - y],
    ['left', x - bounds.minX],
    ['right', bounds.maxX - x],
    ['top', y - bounds.minY],
  ]
  const [edge] = gaps.reduce((best, gap) => (gap[1] < best[1] ? gap : best))
  const along =
    edge === 'left' || edge === 'right'
      ? share(y, bounds.minY, bounds.maxY)
      : share(x, bounds.minX, bounds.maxX)
  return { edge, along: clamp(along) }
}

export function parseSelfViewDock(raw: string | null): SelfViewDock {
  try {
    const parsed = SelfViewDockSchema.safeParse(JSON.parse(raw ?? ''))
    return parsed.success ? parsed.data : SELF_VIEW.defaultDock
  } catch {
    return SELF_VIEW.defaultDock
  }
}
