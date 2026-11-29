import { asc, count, eq, sql } from 'drizzle-orm'
import type { BaseSQLiteDatabase } from 'drizzle-orm/sqlite-core'
import { FACT_TRANSPARENCY } from '../engine/config/cases'
import { isMedicationId } from '../engine/domain/medication'
import type { PatientCase, PatientFact } from '../engine/schemas/case'
import type { CaseMedication } from '../engine/schemas/medication'
import type { Database } from './client'
import {
  personaChecklistItems,
  personaLines,
  personaMedications,
  personas,
  personaVitals,
} from './schema'

type Writer = BaseSQLiteDatabase<'sync', unknown>
type PersonaRow = typeof personas.$inferSelect
type VitalRow = typeof personaVitals.$inferSelect
type ChecklistItemRow = typeof personaChecklistItems.$inferSelect
type LineRow = typeof personaLines.$inferSelect
type MedicationRow = typeof personaMedications.$inferSelect
type LineKind = LineRow['kind']

function byPersona<Row extends { personaId: string }>(rows: Row[]): Map<string, Row[]> {
  const grouped = new Map<string, Row[]>()
  for (const row of rows) grouped.set(row.personaId, [...(grouped.get(row.personaId) ?? []), row])
  return grouped
}

function toCaseMedications(rows: MedicationRow[]): CaseMedication[] {
  return rows.flatMap(({ medicationId, role, rationale }) =>
    isMedicationId(medicationId) ? [{ id: medicationId, role, rationale }] : [],
  )
}

function toPersona(
  row: PersonaRow,
  vitals: VitalRow[],
  checklist: ChecklistItemRow[],
  lines: LineRow[],
  medications: MedicationRow[],
): PatientCase {
  const linesOf = (kind: LineKind) => lines.filter((line) => line.kind === kind)
  const textsOf = (kind: Exclude<LineKind, 'fact'>) => linesOf(kind).map((line) => line.text)
  const vocabulary = textsOf('vocabulary')
  return {
    id: row.id,
    name: row.name,
    age: row.age,
    sex: row.sex,
    occupation: row.occupation,
    setting: row.setting,
    difficulty: row.difficulty,
    minutes: row.minutes,
    avatar: { model: row.avatarModel, rig: row.avatarRig, mood: row.avatarMood },
    complaint: row.complaint,
    quote: row.quote,
    triageNote: row.triageNote,
    vitals: vitals.map(({ instrument, label, value, unit, indicated, rationale }) => ({
      instrument,
      label,
      value,
      unit,
      indicated,
      rationale,
    })),
    greeting: row.greeting,
    manner: row.manner,
    facts: linesOf('fact').map((line) => ({
      text: line.text,
      transparency: line.transparency ?? FACT_TRANSPARENCY.blank,
    })),
    concern: row.concern,
    diagnosis: row.diagnosis,
    differentials: textsOf('differential'),
    teachingPoint: row.teachingPoint,
    medications: toCaseMedications(medications),
    voice: row.voice,
    ...(row.voiceSample && { voiceSample: row.voiceSample }),
    ...(vocabulary.length > 0 && { vocabulary }),
    checklist: checklist.map(({ itemId, category, label, showInInterview }) => ({
      id: itemId,
      category,
      label,
      ...(showInInterview && { showInInterview }),
    })),
  }
}

function loadPersonas(database: Database, id?: string): PatientCase[] {
  const rows = database
    .select()
    .from(personas)
    .where(id === undefined ? undefined : eq(personas.id, id))
    .orderBy(sql`rowid`)
    .all()
  if (rows.length === 0) return []

  const vitals = byPersona(
    database
      .select()
      .from(personaVitals)
      .where(id === undefined ? undefined : eq(personaVitals.personaId, id))
      .orderBy(asc(personaVitals.position))
      .all(),
  )
  const checklist = byPersona(
    database
      .select()
      .from(personaChecklistItems)
      .where(id === undefined ? undefined : eq(personaChecklistItems.personaId, id))
      .orderBy(asc(personaChecklistItems.position))
      .all(),
  )
  const lines = byPersona(
    database
      .select()
      .from(personaLines)
      .where(id === undefined ? undefined : eq(personaLines.personaId, id))
      .orderBy(asc(personaLines.position))
      .all(),
  )

  const medications = byPersona(
    database
      .select()
      .from(personaMedications)
      .where(id === undefined ? undefined : eq(personaMedications.personaId, id))
      .orderBy(asc(personaMedications.position))
      .all(),
  )

  return rows.map((row) =>
    toPersona(
      row,
      vitals.get(row.id) ?? [],
      checklist.get(row.id) ?? [],
      lines.get(row.id) ?? [],
      medications.get(row.id) ?? [],
    ),
  )
}

function factRows(personaId: string, facts: readonly PatientFact[]): LineRow[] {
  return facts.map(({ text, transparency }, position) => ({
    personaId,
    kind: 'fact',
    position,
    text,
    transparency,
  }))
}

function textRows(
  personaId: string,
  kind: Exclude<LineKind, 'fact'>,
  texts: readonly string[],
): LineRow[] {
  return texts.map((text, position) => ({ personaId, kind, position, text, transparency: null }))
}

function writePersona(writer: Writer, persona: PatientCase): void {
  const {
    id,
    avatar,
    vitals,
    facts,
    differentials,
    vocabulary = [],
    checklist,
    medications,
    voiceSample,
    ...fields
  } = persona
  const row = {
    ...fields,
    voiceSample: voiceSample ?? null,
    avatarModel: avatar.model,
    avatarRig: avatar.rig,
    avatarMood: avatar.mood,
  }
  writer
    .insert(personas)
    .values({ id, ...row })
    .onConflictDoUpdate({
      target: personas.id,
      set: { ...row, updatedAt: sql`(datetime('now'))` },
    })
    .run()

  writer.delete(personaVitals).where(eq(personaVitals.personaId, id)).run()
  writer.delete(personaChecklistItems).where(eq(personaChecklistItems.personaId, id)).run()
  writer.delete(personaLines).where(eq(personaLines.personaId, id)).run()
  writer.delete(personaMedications).where(eq(personaMedications.personaId, id)).run()

  if (vitals.length > 0) {
    writer
      .insert(personaVitals)
      .values(vitals.map((vital, position) => ({ personaId: id, position, ...vital })))
      .run()
  }
  if (checklist.length > 0) {
    writer
      .insert(personaChecklistItems)
      .values(
        checklist.map(({ id: itemId, category, label, showInInterview }, position) => ({
          personaId: id,
          position,
          itemId,
          category,
          label,
          showInInterview: category === 'background' && showInInterview === true,
        })),
      )
      .run()
  }
  const lines = [
    ...factRows(id, facts),
    ...textRows(id, 'differential', differentials),
    ...textRows(id, 'vocabulary', vocabulary),
  ]
  if (lines.length > 0) writer.insert(personaLines).values(lines).run()
  writeMedications(writer, id, medications)
}

export function writeMedications(
  writer: Writer,
  personaId: string,
  medications: readonly CaseMedication[],
): void {
  if (medications.length === 0) return
  writer
    .insert(personaMedications)
    .values(
      medications.map(({ id: medicationId, role, rationale }, position) => ({
        personaId,
        medicationId,
        position,
        role,
        rationale,
      })),
    )
    .run()
}

export function listPersonas(database: Database): PatientCase[] {
  return loadPersonas(database)
}

export function findPersona(database: Database, id: string): PatientCase | undefined {
  return loadPersonas(database, id)[0]
}

export function savePersona(database: Database, persona: PatientCase): void {
  database.transaction((transaction) => writePersona(transaction, persona))
}

export function removePersona(database: Database, id: string): boolean {
  return database.delete(personas).where(eq(personas.id, id)).run().changes > 0
}

export function seedPersonas(database: Database, defaults: readonly PatientCase[]): number {
  return database.transaction((transaction) => {
    const existing = transaction.select({ total: count() }).from(personas).get()?.total ?? 0
    if (existing > 0) return 0
    for (const persona of defaults) writePersona(transaction, persona)
    return defaults.length
  })
}
