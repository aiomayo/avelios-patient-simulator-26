import type { DataSource } from 'typeorm'
import { PatientFactEntity, type PatientFact } from './entities/patient-fact'
import { PatientEntity, type Patient } from './entities/patient'

export interface PatientWithFacts extends Patient {
  facts: PatientFact[]
}

function attachFacts(patients: Patient[], facts: PatientFact[]): PatientWithFacts[] {
  const factsByPatient = new Map<string, PatientFact[]>()
  for (const fact of facts) {
    const patientFacts = factsByPatient.get(fact.patientId) ?? []
    patientFacts.push(fact)
    factsByPatient.set(fact.patientId, patientFacts)
  }
  return patients.map((patient) => ({ ...patient, facts: factsByPatient.get(patient.id) ?? [] }))
}

export async function listPatients(dataSource: DataSource): Promise<PatientWithFacts[]> {
  const [patients, facts] = await Promise.all([
    dataSource.getRepository(PatientEntity).find({ order: { lastName: 'ASC', firstName: 'ASC' } }),
    dataSource
      .getRepository(PatientFactEntity)
      .find({ order: { patientId: 'ASC', kind: 'ASC', position: 'ASC' } }),
  ])
  return attachFacts(patients, facts)
}

export async function findPatient(
  dataSource: DataSource,
  id: string,
): Promise<PatientWithFacts | undefined> {
  const patient = await dataSource.getRepository(PatientEntity).findOneBy({ id })
  if (!patient) return undefined
  const facts = await dataSource
    .getRepository(PatientFactEntity)
    .find({ where: { patientId: id }, order: { kind: 'ASC', position: 'ASC' } })
  return { ...patient, facts }
}
