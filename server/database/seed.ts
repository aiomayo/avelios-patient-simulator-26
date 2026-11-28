import { readFile } from 'node:fs/promises'
import { inArray, sql } from 'drizzle-orm'
import {
  PatientSeedFileSchema,
  type PatientFactSeed,
  type PatientSeed,
} from '../../shared/schemas/patient'
import type { AppDatabase } from './client'
import {
  avatarModels,
  patientFacts,
  patients,
  type NewPatient,
  type NewPatientFact,
  type PatientFactKind,
} from './schema'

const DEFAULT_SEED_FILE = new URL('../../patients/patients.json', import.meta.url)

export async function loadPatientSeed(file = DEFAULT_SEED_FILE): Promise<PatientSeed[]> {
  const contents = await readFile(file, 'utf8')
  return PatientSeedFileSchema.parse(JSON.parse(contents)).patients
}

function toFacts(
  patientId: string,
  kind: PatientFactKind,
  facts: PatientFactSeed[],
): NewPatientFact[] {
  return facts.map((fact, position) => ({ patientId, kind, position, ...fact }))
}

export function seedPatients(
  database: AppDatabase,
  seedPatients: PatientSeed[],
  modelFiles: string[],
) {
  return database.transaction((transaction) => {
    if (modelFiles.length > 0) {
      transaction
        .insert(avatarModels)
        .values(modelFiles.map((fileName) => ({ fileName })))
        .onConflictDoNothing({ target: avatarModels.fileName })
        .run()
    }
    const models = transaction
      .select()
      .from(avatarModels)
      .where(inArray(avatarModels.fileName, modelFiles))
      .all()
    const modelIds = new Map(models.map(({ fileName, id }) => [fileName, id]))

    const patientRows: NewPatient[] = seedPatients.map((patient) => ({
      id: patient.id,
      firstName: patient.first_name,
      lastName: patient.last_name,
      age: patient.age,
      sex: patient.sex,
      avatarModelId: modelIds.get(patient.avatar_model),
      chattiness: patient.chattiness,
      friendliness: patient.friendliness,
      pain: patient.pain,
      exaggeration: patient.exaggeration,
      illness: patient.illness,
    }))

    if (patientRows.length === 0) return { patients: 0, facts: 0 }

    for (const patient of patientRows) {
      if (patient.avatarModelId === undefined) {
        throw new Error(`No copied avatar model for seed patient ${patient.id}`)
      }
      transaction
        .insert(patients)
        .values(patient)
        .onConflictDoUpdate({
          target: patients.id,
          set: {
            firstName: patient.firstName,
            lastName: patient.lastName,
            age: patient.age,
            sex: patient.sex,
            avatarModelId: patient.avatarModelId,
            chattiness: patient.chattiness,
            friendliness: patient.friendliness,
            pain: patient.pain,
            exaggeration: patient.exaggeration,
            illness: patient.illness,
            updatedAt: sql`datetime('now')`,
          },
        })
        .run()
    }

    const patientIds = patientRows.map(({ id }) => id)
    transaction.delete(patientFacts).where(inArray(patientFacts.patientId, patientIds)).run()

    const factRows = seedPatients.flatMap((patient) => [
      ...toFacts(patient.id, 'pre-existing-condition', patient['pre-existing_conditions']),
      ...toFacts(patient.id, 'medication', patient.medication),
      ...toFacts(patient.id, 'information', patient.information),
    ])
    if (factRows.length > 0) transaction.insert(patientFacts).values(factRows).run()

    return { patients: patientRows.length, facts: factRows.length }
  })
}
