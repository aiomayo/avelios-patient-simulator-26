import { type SQL, type SQLWrapper, sql } from 'drizzle-orm'
import { check, index, integer, primaryKey, real, sqliteTable, text } from 'drizzle-orm/sqlite-core'
import { AVATAR_MOODS, AVATAR_RIGS } from '../engine/schemas/avatar'
import {
  CASE_DIFFICULTIES,
  CHECKLIST_CATEGORIES,
  type CaseSummary,
  PATIENT_SEXES,
} from '../engine/schemas/case'
import type { DiagnosisAnswer, DiagnosisReport } from '../engine/schemas/diagnosis'
import { INSTRUMENT_IDS, type VitalReview } from '../engine/schemas/instrument'
import { MEDICATION_FORMS, MEDICATION_ROLES } from '../engine/schemas/medication'
import type { TimedReading } from '../engine/schemas/session'
import type { TranscriptEntry } from '../engine/schemas/transcript'

export const PERSONA_LINE_KINDS = ['fact', 'differential', 'vocabulary'] as const

function oneOf(column: SQLWrapper, values: readonly string[]): SQL {
  return sql`${column} IN (${sql.raw(values.map((value) => `'${value}'`).join(', '))})`
}

export const personas = sqliteTable(
  'persona',
  {
    id: text().primaryKey(),
    name: text().notNull(),
    age: integer().notNull(),
    sex: text({ enum: PATIENT_SEXES }).notNull(),
    occupation: text().notNull(),
    setting: text().notNull(),
    difficulty: text({ enum: CASE_DIFFICULTIES }).notNull(),
    minutes: integer().notNull(),
    avatarModel: text('avatar_model').notNull(),
    avatarRig: text('avatar_rig', { enum: AVATAR_RIGS }).notNull(),
    avatarMood: text('avatar_mood', { enum: AVATAR_MOODS }).notNull(),
    complaint: text().notNull(),
    quote: text().notNull(),
    triageNote: text('triage_note').notNull(),
    greeting: text().notNull(),
    manner: text().notNull(),
    concern: text().notNull(),
    diagnosis: text().notNull(),
    teachingPoint: text('teaching_point').notNull(),
    voice: text().notNull(),
    voiceSample: text('voice_sample'),
    createdAt: text('created_at')
      .notNull()
      .default(sql`(datetime('now'))`),
    updatedAt: text('updated_at')
      .notNull()
      .default(sql`(datetime('now'))`),
  },
  (table) => [
    check('persona_age', sql`${table.age} > 0`),
    check('persona_minutes', sql`${table.minutes} > 0`),
    check('persona_sex', oneOf(table.sex, PATIENT_SEXES)),
    check('persona_difficulty', oneOf(table.difficulty, CASE_DIFFICULTIES)),
    check('persona_avatar_rig', oneOf(table.avatarRig, AVATAR_RIGS)),
    check('persona_avatar_mood', oneOf(table.avatarMood, AVATAR_MOODS)),
  ],
)

export const personaVitals = sqliteTable(
  'persona_vital',
  {
    personaId: text('persona_id')
      .notNull()
      .references(() => personas.id, { onDelete: 'cascade' }),
    position: integer().notNull(),
    instrument: text({ enum: INSTRUMENT_IDS }).notNull(),
    label: text().notNull(),
    value: text().notNull(),
    unit: text().notNull(),
    indicated: integer({ mode: 'boolean' }).notNull(),
    rationale: text().notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.personaId, table.position] }),
    check('persona_vital_instrument', oneOf(table.instrument, INSTRUMENT_IDS)),
  ],
)

export const personaChecklistItems = sqliteTable(
  'persona_checklist_item',
  {
    personaId: text('persona_id')
      .notNull()
      .references(() => personas.id, { onDelete: 'cascade' }),
    position: integer().notNull(),
    itemId: text('item_id').notNull(),
    category: text({ enum: CHECKLIST_CATEGORIES }).notNull(),
    label: text().notNull(),
    showInInterview: integer('show_in_interview', { mode: 'boolean' }).notNull().default(false),
  },
  (table) => [
    primaryKey({ columns: [table.personaId, table.position] }),
    check('persona_checklist_item_category', oneOf(table.category, CHECKLIST_CATEGORIES)),
  ],
)

export const personaLines = sqliteTable(
  'persona_line',
  {
    personaId: text('persona_id')
      .notNull()
      .references(() => personas.id, { onDelete: 'cascade' }),
    kind: text({ enum: PERSONA_LINE_KINDS }).notNull(),
    position: integer().notNull(),
    text: text().notNull(),
    transparency: real().notNull().default(1),
  },
  (table) => [
    primaryKey({ columns: [table.personaId, table.kind, table.position] }),
    check('persona_line_kind', oneOf(table.kind, PERSONA_LINE_KINDS)),
  ],
)

export const medications = sqliteTable(
  'medication',
  {
    id: text().primaryKey(),
    position: integer().notNull(),
    name: text().notNull(),
    drugClass: text('drug_class').notNull(),
    form: text({ enum: MEDICATION_FORMS }).notNull(),
    imageFile: text('image_file'),
    imageAuthor: text('image_author'),
    imageLicense: text('image_license'),
    imageSource: text('image_source'),
  },
  (table) => [check('medication_form', oneOf(table.form, MEDICATION_FORMS))],
)

export const personaMedications = sqliteTable(
  'persona_medication',
  {
    personaId: text('persona_id')
      .notNull()
      .references(() => personas.id, { onDelete: 'cascade' }),
    medicationId: text('medication_id')
      .notNull()
      .references(() => medications.id, { onDelete: 'restrict' }),
    position: integer().notNull(),
    role: text({ enum: MEDICATION_ROLES }).notNull(),
    rationale: text().notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.personaId, table.medicationId] }),
    check('persona_medication_role', oneOf(table.role, MEDICATION_ROLES)),
  ],
)

const ISO_NOW = sql`(strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))`

export const interviewSessions = sqliteTable(
  'interview_session',
  {
    id: text().primaryKey(),
    caseId: text('case_id').notNull(),
    patient: text({ mode: 'json' }).$type<CaseSummary>().notNull(),
    entries: text({ mode: 'json' }).$type<TranscriptEntry[]>().notNull(),
    readings: text({ mode: 'json' }).$type<TimedReading[]>().notNull(),
    durationMs: integer('duration_ms').notNull(),
    answer: text({ mode: 'json' }).$type<DiagnosisAnswer>(),
    diagnosisReview: text('diagnosis_review', { mode: 'json' }).$type<DiagnosisReport>(),
    vitalsReview: text('vitals_review', { mode: 'json' }).$type<VitalReview[]>(),
    createdAt: text('created_at').notNull().default(ISO_NOW),
    updatedAt: text('updated_at').notNull().default(ISO_NOW),
  },
  (table) => [
    index('interview_session_created_at').on(table.createdAt),
    check('interview_session_duration', sql`${table.durationMs} >= 0`),
  ],
)
