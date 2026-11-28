import { readFile } from 'node:fs/promises'
import { In, type DataSource } from 'typeorm'
import {
  PatientSeedFileSchema,
  type PatientFactSeed,
  type PatientSeed,
} from '../../shared/schemas/patient'
import { PatientFactEntity, type PatientFactKind } from './entities/patient-fact'
import { PatientEntity } from './entities/patient'

const DEFAULT_SEED_FILE = new URL('../../patients/patients.json', import.meta.url)

export async function loadPatientSeed(file = DEFAULT_SEED_FILE): Promise<PatientSeed[]> {
  const contents = await readFile(file, 'utf8')
  return PatientSeedFileSchema.parse(JSON.parse(contents)).patients
}

function toFacts(patientId: string, kind: PatientFactKind, facts: PatientFactSeed[]) {
  return facts.map((fact, position) => ({ patientId, kind, position, ...fact }))
}

export async function seedPatients(dataSource: DataSource, patients: PatientSeed[]) {
  return dataSource.transaction(async (manager) => {
    const patientRepository = manager.getRepository(PatientEntity)
    const factRepository = manager.getRepository(PatientFactEntity)
    const patientRows = patients.map((patient) => ({
      id: patient.id,
      firstName: patient.first_name,
      lastName: patient.last_name,
      age: patient.age,
      sex: patient.sex,
      chattiness: patient.chattiness,
      friendliness: patient.friendliness,
      pain: patient.pain,
      exaggeration: patient.exaggeration,
      illness: patient.illness,
    }))

    if (patientRows.length === 0) return { patients: 0, facts: 0 }

    await patientRepository.upsert(patientRows, ['id'])
    const patientIds = patientRows.map(({ id }) => id)
    await factRepository.delete({ patientId: In(patientIds) })

    const factRows = patients.flatMap((patient) => [
      ...toFacts(patient.id, 'pre-existing-condition', patient['pre-existing_conditions']),
      ...toFacts(patient.id, 'medication', patient.medication),
      ...toFacts(patient.id, 'information', patient.information),
    ])
    if (factRows.length > 0) await factRepository.insert(factRows)

    return { patients: patientRows.length, facts: factRows.length }
  })
}
