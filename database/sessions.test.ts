import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { PATIENT_CASES } from '../engine/config/cases'
import { toCaseSummary } from '../engine/domain/case'
import { buildDiagnosisReport } from '../engine/domain/diagnosis'
import type { DiagnosisAnswer } from '../engine/schemas/diagnosis'
import type { SessionDraft } from '../engine/schemas/session'
import { type Database, openDatabase } from './client'
import { migrateDatabase } from './migrate'
import { createSession, findSession, listSessions, updateSession } from './sessions'

let database: Database

beforeEach(() => {
  database = openDatabase(':memory:')
  migrateDatabase(database)
})

afterEach(() => {
  database.$client.close()
})

const patientCase = PATIENT_CASES[0]!

const draft: SessionDraft = {
  patient: toCaseSummary(patientCase),
  entries: [
    { id: 'e1', speaker: 'student', text: 'What brings you in?', final: true, at: 0 },
    { id: 'e2', speaker: 'patient', text: 'My chest hurts.', final: true, at: 1500 },
  ],
  readings: [{ instrument: 'pulse', label: 'Pulse', value: '104', unit: 'bpm', at: 3000 }],
  durationMs: 90_000,
}

const answer: DiagnosisAnswer = {
  diagnosis: 'STEMI',
  differentials: ['PE'],
  medications: ['aspirin'],
  reasoning: 'Pain',
}

const report = buildDiagnosisReport(patientCase, answer, {
  primary: { verdict: 'correct', comment: 'Right.' },
  differentials: [],
  extraDifferentials: [],
  reasoning: { rating: 'competent', comment: 'Fine.' },
  nextSteps: [],
})

describe('createSession', () => {
  it('stores the draft and reads it back with empty reviews', () => {
    const created = createSession(database, draft)

    expect(created).toMatchObject({ ...draft, answer: null, diagnosisReview: null })
    expect(created.vitalsReview).toBeNull()
    expect(new Date(created.createdAt).toISOString()).toBe(created.createdAt)
    expect(findSession(database, created.id)).toEqual(created)
  })
})

describe('updateSession', () => {
  it('saves the answer, then the review, then clears the review on a new answer', () => {
    const { id } = createSession(database, draft)

    expect(updateSession(database, id, { answer })).toBe(true)
    expect(updateSession(database, id, { diagnosisReview: report })).toBe(true)
    expect(findSession(database, id)).toMatchObject({ answer, diagnosisReview: report })

    updateSession(database, id, { answer: null })
    expect(findSession(database, id)).toMatchObject({ answer: null, diagnosisReview: null })
  })

  it('reports whether the session existed', () => {
    expect(updateSession(database, 'nobody', { vitalsReview: [] })).toBe(false)
  })
})

describe('listSessions', () => {
  it('lists the newest session first with its summary', () => {
    const older = createSession(database, draft)
    const newer = createSession(database, { ...draft, durationMs: 5000 })
    updateSession(database, older.id, { answer, diagnosisReview: report })

    expect(listSessions(database, 10)).toEqual([
      {
        id: newer.id,
        createdAt: newer.createdAt,
        patient: draft.patient,
        durationMs: 5000,
        diagnosis: null,
        scorePercent: null,
      },
      {
        id: older.id,
        createdAt: older.createdAt,
        patient: draft.patient,
        durationMs: 90_000,
        diagnosis: 'STEMI',
        scorePercent: report.score.percent,
      },
    ])
    expect(listSessions(database, 1)).toHaveLength(1)
  })
})

describe('findSession', () => {
  it('returns undefined for an unknown id', () => {
    expect(findSession(database, 'nobody')).toBeUndefined()
  })
})
