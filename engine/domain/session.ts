import type { SessionRecord, SessionSummary, SessionUpdate } from '../schemas/session'
import { isCurrentDiagnosisReport } from './diagnosis'

type SummarySource = Pick<
  SessionRecord,
  'id' | 'createdAt' | 'patient' | 'durationMs' | 'answer' | 'diagnosisReview'
>

export function toSessionSummary(session: SummarySource): SessionSummary {
  return {
    id: session.id,
    createdAt: session.createdAt,
    patient: session.patient,
    durationMs: session.durationMs,
    diagnosis: session.answer?.diagnosis ?? null,
    scorePercent: isCurrentDiagnosisReport(session.diagnosisReview)
      ? session.diagnosisReview.score.percent
      : null,
  }
}

export function resolveSessionUpdate(update: SessionUpdate): SessionUpdate {
  if (update.answer !== undefined && update.diagnosisReview === undefined) {
    return { ...update, diagnosisReview: null }
  }
  return update
}
