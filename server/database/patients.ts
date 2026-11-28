import { asc, eq } from 'drizzle-orm'
import type { AppDatabase } from './client'
import { patientFacts, patients, type Patient, type PatientFact } from './schema'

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

export function listPatients(database: AppDatabase): PatientWithFacts[] {
  const patientRows = database
    .select()
    .from(patients)
    .orderBy(asc(patients.lastName), asc(patients.firstName))
    .all()
  const facts = database
    .select()
    .from(patientFacts)
    .orderBy(asc(patientFacts.patientId), asc(patientFacts.kind), asc(patientFacts.position))
    .all()
  return attachFacts(patientRows, facts)
}

export function findPatient(database: AppDatabase, id: string): PatientWithFacts | undefined {
  const patient = database.select().from(patients).where(eq(patients.id, id)).get()
  if (!patient) return undefined
  const facts = database
    .select()
    .from(patientFacts)
    .where(eq(patientFacts.patientId, id))
    .orderBy(asc(patientFacts.kind), asc(patientFacts.position))
    .all()
  return { ...patient, facts }
}
