import { describe, expect, it } from 'vitest'
import { PATIENT_CASES } from '~engine/config/cases'
import { toCaseSummary } from '~engine/domain/case'
import { buildDiagnosisReport } from '~engine/domain/diagnosis'
import { resolveSessionUpdate, toSessionSummary } from '~engine/domain/session'
import type { DiagnosisAnswer, DiagnosisEvaluation } from '~engine/schemas/diagnosis'
import type { SessionRecord } from '~engine/schemas/session'

const patientCase = PATIENT_CASES[0]!

const answer: DiagnosisAnswer = {
  diagnosis: 'STEMI',
  differentials: [],
  medications: [],
  reasoning: '',
}

const evaluation: DiagnosisEvaluation = {
  primary: { verdict: 'correct', comment: '' },
  differentials: [],
  extraDifferentials: [],
  reasoning: { rating: 'developing', comment: '' },
  nextSteps: [],
}

const session: SessionRecord = {
  id: 'session-1',
  createdAt: '2026-11-29T10:00:00.000Z',
  patient: toCaseSummary(patientCase),
  entries: [],
  readings: [],
  durationMs: 61_000,
  answer: null,
  diagnosisReview: null,
  vitalsReview: null,
}

describe('toSessionSummary', () => {
  it('leaves diagnosis and score empty before a diagnosis is given', () => {
    expect(toSessionSummary(session)).toEqual({
      id: 'session-1',
      createdAt: '2026-11-29T10:00:00.000Z',
      patient: session.patient,
      durationMs: 61_000,
      diagnosis: null,
      scorePercent: null,
    })
  })

  it('takes the diagnosis from the answer and the score from the review', () => {
    const diagnosisReview = buildDiagnosisReport(patientCase, answer, evaluation)
    const summary = toSessionSummary({ ...session, answer, diagnosisReview })
    expect(summary.diagnosis).toBe('STEMI')
    expect(summary.scorePercent).toBe(diagnosisReview.score.percent)
  })

  it('ignores a review from an older report version', () => {
    const diagnosisReview = buildDiagnosisReport(patientCase, answer, evaluation)
    const stale = { ...diagnosisReview, version: 1 } as unknown as SessionRecord['diagnosisReview']
    expect(toSessionSummary({ ...session, answer, diagnosisReview: stale }).scorePercent).toBeNull()
  })
})

describe('resolveSessionUpdate', () => {
  it('clears the review when only a new answer arrives', () => {
    expect(resolveSessionUpdate({ answer })).toEqual({ answer, diagnosisReview: null })
    expect(resolveSessionUpdate({ answer: null })).toEqual({ answer: null, diagnosisReview: null })
  })

  it('keeps a review sent with the answer and leaves other updates alone', () => {
    const diagnosisReview = buildDiagnosisReport(patientCase, answer, evaluation)
    expect(resolveSessionUpdate({ answer, diagnosisReview })).toEqual({ answer, diagnosisReview })
    expect(resolveSessionUpdate({ vitalsReview: [] })).toEqual({ vitalsReview: [] })
  })
})
