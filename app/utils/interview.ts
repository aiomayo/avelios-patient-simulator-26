import type { ShallowRef } from 'vue'
import type { BodyMoment } from '~engine/schemas/avatar'

export type InterviewPhase =
  | 'idle'
  | 'connecting'
  | 'waiting'
  | 'live'
  | 'reconnecting'
  | 'ended'
  | 'failed'

export type PatientState = 'initializing' | 'idle' | 'listening' | 'thinking' | 'speaking'

export type InterviewMood = 'idle' | 'listening' | 'thinking' | 'speaking'

export interface PatientMoment extends BodyMoment {
  id: number
}

export type InterviewFailureKind =
  | 'mic-denied'
  | 'mic-missing'
  | 'not-configured'
  | 'connection'
  | 'disconnected'

export interface InterviewFailure {
  kind: InterviewFailureKind
  detail?: string
}

export interface InterviewDriver {
  start: () => Promise<void>
  stop: () => Promise<void>
  setMuted: (muted: boolean) => Promise<void>
  setCamera: (on: boolean) => Promise<void>
  sendText: (text: string) => Promise<void>
  resumeAudio: () => Promise<void>
  patientLevel: () => number
  studentLevel: () => number
  patientTrack: ShallowRef<MediaStreamTrack | null>
  studentVideo: ShallowRef<MediaStreamTrack | null>
}

export function formatClock(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000))
  const minutes = Math.floor(total / 60)
  const seconds = total % 60
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`
}

const SESSION_DATE = new Intl.DateTimeFormat(undefined, {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
})

export function formatSessionDate(iso: string): string {
  const date = new Date(iso)
  return Number.isNaN(date.getTime()) ? '' : SESSION_DATE.format(date)
}

export function isPatientState(value: unknown): value is PatientState {
  return (
    value === 'initializing' ||
    value === 'idle' ||
    value === 'listening' ||
    value === 'thinking' ||
    value === 'speaking'
  )
}
