import { sql } from 'drizzle-orm'
import {
  check,
  foreignKey,
  index,
  integer,
  real,
  sqliteTable,
  text,
  unique,
} from 'drizzle-orm/sqlite-core'

export const PATIENT_SEXES = ['female', 'male'] as const
export const PATIENT_FACT_KINDS = ['pre-existing-condition', 'medication', 'information'] as const

export const avatarModels = sqliteTable('avatar_model', {
  id: integer().primaryKey({ autoIncrement: true }),
  fileName: text('file_name').notNull().unique(),
})

export const patients = sqliteTable(
  'patient',
  {
    id: text().primaryKey(),
    firstName: text('first_name').notNull(),
    lastName: text('last_name').notNull(),
    age: integer().notNull(),
    sex: text({ enum: PATIENT_SEXES }).notNull(),
    avatarModelId: integer('avatar_model_id').references(() => avatarModels.id, {
      onDelete: 'set null',
    }),
    chattiness: real().notNull(),
    friendliness: real().notNull(),
    pain: real().notNull(),
    exaggeration: real().notNull(),
    illness: text().notNull(),
    createdAt: text('created_at')
      .notNull()
      .default(sql`(datetime('now'))`),
    updatedAt: text('updated_at')
      .notNull()
      .default(sql`(datetime('now'))`),
  },
  (table) => [
    index('IDX_patient_illness').on(table.illness),
    index('IDX_patient_avatar_model_id').on(table.avatarModelId),
    check('CHK_patient_age', sql`${table.age} > 0`),
    check('CHK_patient_sex', sql`${table.sex} IN ('female', 'male')`),
    check('CHK_patient_chattiness', sql`${table.chattiness} BETWEEN -1 AND 1`),
    check('CHK_patient_friendliness', sql`${table.friendliness} BETWEEN -1 AND 1`),
    check('CHK_patient_pain', sql`${table.pain} BETWEEN -1 AND 1`),
    check('CHK_patient_exaggeration', sql`${table.exaggeration} BETWEEN -1 AND 1`),
  ],
)

export const patientFacts = sqliteTable(
  'patient_fact',
  {
    id: integer().primaryKey({ autoIncrement: true }),
    patientId: text('patient_id').notNull(),
    kind: text({ enum: PATIENT_FACT_KINDS }).notNull(),
    content: text().notNull(),
    transparency: real().notNull(),
    importance: integer().notNull(),
    position: integer().notNull(),
  },
  (table) => [
    index('IDX_patient_fact_patient_id').on(table.patientId),
    unique('UQ_patient_fact_position').on(table.patientId, table.kind, table.position),
    foreignKey({
      name: 'FK_patient_fact_patient',
      columns: [table.patientId],
      foreignColumns: [patients.id],
    }).onDelete('cascade'),
    check(
      'CHK_patient_fact_kind',
      sql`${table.kind} IN ('pre-existing-condition', 'medication', 'information')`,
    ),
    check('CHK_patient_fact_transparency', sql`${table.transparency} BETWEEN -1 AND 1`),
    check('CHK_patient_fact_importance', sql`${table.importance} IN (0, 1)`),
    check('CHK_patient_fact_position', sql`${table.position} >= 0`),
  ],
)

export type Patient = typeof patients.$inferSelect
export type NewPatient = typeof patients.$inferInsert
export type PatientFact = typeof patientFacts.$inferSelect
export type NewPatientFact = typeof patientFacts.$inferInsert
export type PatientFactKind = PatientFact['kind']
