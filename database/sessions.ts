import { randomUUID } from 'node:crypto'
import { desc, eq, sql } from 'drizzle-orm'
import { resolveSessionUpdate, toSessionSummary } from '../engine/domain/session'
import type {
  SessionDraft,
  SessionRecord,
  SessionSummary,
  SessionUpdate,
} from '../engine/schemas/session'
import type { Database } from './client'
import { interviewSessions } from './schema'

type SessionRow = typeof interviewSessions.$inferSelect

function toRecord(row: SessionRow): SessionRecord {
  return {
    id: row.id,
    createdAt: row.createdAt,
    patient: row.patient,
    entries: row.entries,
    readings: row.readings,
    durationMs: row.durationMs,
    answer: row.answer && { ...row.answer, medications: row.answer.medications ?? [] },
    diagnosisReview: row.diagnosisReview,
    vitalsReview: row.vitalsReview,
  }
}

export function createSession(database: Database, draft: SessionDraft): SessionRecord {
  const row = database
    .insert(interviewSessions)
    .values({ id: randomUUID(), caseId: draft.patient.id, ...draft })
    .returning()
    .get()
  return toRecord(row)
}

export function findSession(database: Database, id: string): SessionRecord | undefined {
  const row = database.select().from(interviewSessions).where(eq(interviewSessions.id, id)).get()
  return row && toRecord(row)
}

export function updateSession(database: Database, id: string, update: SessionUpdate): boolean {
  const changes = resolveSessionUpdate(update)
  return (
    database
      .update(interviewSessions)
      .set({ ...changes, updatedAt: sql`(strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))` })
      .where(eq(interviewSessions.id, id))
      .run().changes > 0
  )
}

export function listSessions(database: Database, limit: number): SessionSummary[] {
  return database
    .select({
      id: interviewSessions.id,
      createdAt: interviewSessions.createdAt,
      patient: interviewSessions.patient,
      durationMs: interviewSessions.durationMs,
      answer: interviewSessions.answer,
      diagnosisReview: interviewSessions.diagnosisReview,
    })
    .from(interviewSessions)
    .orderBy(desc(interviewSessions.createdAt), desc(sql`rowid`))
    .limit(limit)
    .all()
    .map(toSessionSummary)
}
