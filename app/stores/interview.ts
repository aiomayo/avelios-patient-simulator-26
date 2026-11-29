import { initialBody, moodFromExpression } from '~engine/domain/avatar'
import { applySegment, type TranscriptSegment } from '~engine/domain/transcript'
import type { DebriefReport } from '~engine/domain/debrief'
import { isCurrentDiagnosisReport } from '~engine/domain/diagnosis'
import type { AvatarBody, AvatarMood, BodyMove } from '~engine/schemas/avatar'
import type { CaseSummary } from '~engine/schemas/case'
import type { DiagnosisAnswer, DiagnosisReport } from '~engine/schemas/diagnosis'
import type { InstrumentId, Reading, VitalReview } from '~engine/schemas/instrument'
import type {
  SessionDraft,
  SessionRecord,
  SessionUpdate,
  TimedReading,
} from '~engine/schemas/session'
import type { TranscriptEntry } from '~engine/schemas/transcript'

const STORAGE_KEY = 'vip:last-interview'
const KEPT_MOMENTS = 8

interface StoredInterview {
  sessionId?: string | null
  recordedAt?: string | null
  patient: CaseSummary
  entries: TranscriptEntry[]
  readings?: TimedReading[]
  durationMs: number
  answer?: DiagnosisAnswer | null
  diagnosisReview?: DiagnosisReport | null
  vitalsReview?: VitalReview[] | null
}

interface SessionLink {
  id: string | null
}

export const useInterviewStore = defineStore('interview', () => {
  const patient = ref<CaseSummary | null>(null)
  const phase = ref<InterviewPhase>('idle')
  const patientState = ref<PatientState>('initializing')
  const patientMood = ref<AvatarMood>('neutral')
  const patientBody = ref<AvatarBody>(initialBody('neutral'))
  const patientMoments = ref<PatientMoment[]>([])
  let momentId = 0
  const entries = ref<TranscriptEntry[]>([])
  const readings = ref<TimedReading[]>([])
  const measuring = ref<InstrumentId | null>(null)
  const muted = ref(false)
  const studentSpeaking = ref(false)
  const audioBlocked = ref(false)
  const cameraOn = ref(false)
  const cameraAvailable = ref(false)
  const snapshotAt = ref<number | null>(null)
  const startedAt = ref<number | null>(null)
  const durationMs = ref(0)
  const failure = ref<InterviewFailure | null>(null)
  const report = ref<DebriefReport | null>(null)
  const answer = ref<DiagnosisAnswer | null>(null)
  const diagnosisReview = ref<DiagnosisReport | null>(null)
  const vitalsReview = ref<VitalReview[] | null>(null)
  const sessionId = ref<string | null>(null)
  const recordedAt = ref<string | null>(null)
  let link: SessionLink = { id: null }
  let syncing: Promise<void> = Promise.resolve()

  const mood = computed<InterviewMood>(() => {
    if (phase.value !== 'live') return 'idle'
    if (patientState.value === 'speaking' || patientState.value === 'thinking') {
      return patientState.value
    }
    return studentSpeaking.value && !muted.value ? 'listening' : 'idle'
  })

  function prepare(next: CaseSummary) {
    patient.value = next
    phase.value = 'idle'
    patientState.value = 'initializing'
    patientMood.value = next.avatar.mood
    patientBody.value = initialBody(next.avatar.mood)
    patientMoments.value = []
    entries.value = []
    readings.value = []
    measuring.value = null
    muted.value = false
    studentSpeaking.value = false
    audioBlocked.value = false
    cameraOn.value = false
    cameraAvailable.value = false
    snapshotAt.value = null
    startedAt.value = null
    durationMs.value = 0
    failure.value = null
    report.value = null
    answer.value = null
    diagnosisReview.value = null
    vitalsReview.value = null
    linkSession(null, null)
  }

  function linkSession(id: string | null, at: string | null) {
    link = { id }
    sessionId.value = id
    recordedAt.value = at
  }

  function queueSync(task: () => Promise<void>) {
    syncing = syncing.then(task).catch(() => undefined)
  }

  function saveSession() {
    if (!patient.value) return
    const draft: SessionDraft = {
      patient: patient.value,
      entries: entries.value,
      readings: readings.value,
      durationMs: durationMs.value,
    }
    const target = link
    queueSync(async () => {
      const record = await $fetch<SessionRecord>('/api/sessions', { method: 'POST', body: draft })
      target.id = record.id
      if (link !== target) return
      sessionId.value = record.id
      recordedAt.value = record.createdAt
      persist()
    })
  }

  function updateSession(update: SessionUpdate) {
    const target = link
    queueSync(async () => {
      if (!target.id) return
      await $fetch(`/api/sessions/${target.id}`, { method: 'PATCH', body: update })
    })
  }

  function setPhase(next: InterviewPhase) {
    if (next === 'live' && startedAt.value === null) startedAt.value = Date.now()
    phase.value = next
  }

  function setPatientState(next: PatientState) {
    patientState.value = next
  }

  function setPatientExpression(raw: string | undefined) {
    patientMood.value = moodFromExpression(raw, patient.value?.avatar.mood ?? 'neutral')
  }

  function moveBody(move: BodyMove) {
    patientBody.value = move.body
    patientMood.value = move.body.mood
    if (!move.moment) return
    momentId += 1
    patientMoments.value = [...patientMoments.value, { ...move.moment, id: momentId }].slice(
      -KEPT_MOMENTS,
    )
  }

  function setStudentSpeaking(next: boolean) {
    studentSpeaking.value = next
  }

  function pushSegment(segment: Omit<TranscriptSegment, 'at'>) {
    const at = startedAt.value === null ? 0 : Date.now() - startedAt.value
    entries.value = applySegment(entries.value, { ...segment, at })
  }

  function beginMeasure(instrument: InstrumentId) {
    measuring.value = instrument
  }

  function cancelMeasure(instrument: InstrumentId) {
    if (measuring.value === instrument) measuring.value = null
  }

  function recordReading(reading: Reading) {
    if (measuring.value !== reading.instrument) return
    measuring.value = null
    const at = startedAt.value === null ? 0 : Date.now() - startedAt.value
    readings.value = [...readings.value, { ...reading, at }]
  }

  function fail(next: InterviewFailure) {
    failure.value = next
    phase.value = 'failed'
  }

  function finish() {
    durationMs.value = startedAt.value === null ? 0 : Date.now() - startedAt.value
    phase.value = 'ended'
    measuring.value = null
    persist()
    saveSession()
  }

  function submitAnswer(next: DiagnosisAnswer | null) {
    answer.value = next
    diagnosisReview.value = null
    persist()
    updateSession({ answer: next, diagnosisReview: null })
  }

  function setDiagnosisReview(next: DiagnosisReport | null) {
    diagnosisReview.value = next
    persist()
    updateSession({ diagnosisReview: next })
  }

  function setVitalsReview(next: VitalReview[] | null) {
    vitalsReview.value = next
    persist()
    updateSession({ vitalsReview: next })
  }

  function load(record: SessionRecord) {
    prepare(record.patient)
    entries.value = record.entries
    readings.value = record.readings
    durationMs.value = record.durationMs
    answer.value = record.answer
    diagnosisReview.value = isCurrentDiagnosisReport(record.diagnosisReview)
      ? record.diagnosisReview
      : null
    vitalsReview.value = record.vitalsReview
    linkSession(record.id, record.createdAt)
    phase.value = 'ended'
    persist()
  }

  function persist() {
    if (!patient.value) return
    const stored: StoredInterview = {
      sessionId: sessionId.value,
      recordedAt: recordedAt.value,
      patient: patient.value,
      entries: entries.value,
      readings: readings.value,
      durationMs: durationMs.value,
      answer: answer.value,
      diagnosisReview: diagnosisReview.value,
      vitalsReview: vitalsReview.value,
    }
    try {
      sessionStorage.setItem(STORAGE_KEY, JSON.stringify(stored))
    } catch {
      return
    }
  }

  function restore(): boolean {
    if (phase.value === 'ended' && patient.value) return true
    try {
      const raw = sessionStorage.getItem(STORAGE_KEY)
      if (!raw) return false
      const stored = JSON.parse(raw) as StoredInterview
      patient.value = stored.patient
      entries.value = stored.entries
      readings.value = stored.readings ?? []
      durationMs.value = stored.durationMs
      answer.value = stored.answer ?? null
      diagnosisReview.value = isCurrentDiagnosisReport(stored.diagnosisReview)
        ? stored.diagnosisReview
        : null
      vitalsReview.value = stored.vitalsReview ?? null
      linkSession(stored.sessionId ?? null, stored.recordedAt ?? null)
      phase.value = 'ended'
      return true
    } catch {
      return false
    }
  }

  return {
    patient,
    phase,
    patientState,
    patientMood,
    patientBody,
    patientMoments,
    entries,
    readings,
    measuring,
    muted,
    studentSpeaking,
    audioBlocked,
    cameraOn,
    cameraAvailable,
    snapshotAt,
    startedAt,
    durationMs,
    failure,
    report,
    answer,
    diagnosisReview,
    vitalsReview,
    sessionId,
    recordedAt,
    mood,
    prepare,
    setPhase,
    setPatientState,
    setPatientExpression,
    moveBody,
    setStudentSpeaking,
    pushSegment,
    beginMeasure,
    cancelMeasure,
    recordReading,
    fail,
    finish,
    submitAnswer,
    setDiagnosisReview,
    setVitalsReview,
    load,
    restore,
  }
})
