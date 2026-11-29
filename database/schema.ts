import { type SQL, type SQLWrapper, sql } from 'drizzle-orm'
import { check, integer, primaryKey, sqliteTable, text } from 'drizzle-orm/sqlite-core'
import { AVATAR_MOODS, AVATAR_RIGS } from '../engine/schemas/avatar'
import { CASE_DIFFICULTIES, CHECKLIST_CATEGORIES, PATIENT_SEXES } from '../engine/schemas/case'
import { INSTRUMENT_IDS } from '../engine/schemas/instrument'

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
  },
  (table) => [
    primaryKey({ columns: [table.personaId, table.kind, table.position] }),
    check('persona_line_kind', oneOf(table.kind, PERSONA_LINE_KINDS)),
  ],
)
