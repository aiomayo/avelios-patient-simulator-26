import { CAMERA_DEFAULTS, SELF_VIEW } from '../config/camera'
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
