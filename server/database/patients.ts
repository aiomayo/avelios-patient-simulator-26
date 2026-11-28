import { asc, eq, getTableColumns } from 'drizzle-orm'
import { avatarModelUrl } from '../files/avatars'
import type { AppDatabase } from './client'
import { avatarModels, patientFacts, patients, type Patient, type PatientFact } from './schema'

type AvatarModel = typeof avatarModels.$inferSelect
type PatientWithModel = Patient & { avatarModel: AvatarModel | null }
export interface PatientWithFacts extends Patient {
  avatarModel: (AvatarModel & { url: string }) | null
  facts: PatientFact[]
}

function withFacts(patient: PatientWithModel, facts: PatientFact[]): PatientWithFacts {
  const { avatarModel } = patient
  return {
    ...patient,
    avatarModel: avatarModel && { ...avatarModel, url: avatarModelUrl(avatarModel.fileName) },
    facts,
  }
}

function selectPatients(database: AppDatabase) {
  return database
    .select({ ...getTableColumns(patients), avatarModel: getTableColumns(avatarModels) })
    .from(patients)
    .leftJoin(avatarModels, eq(patients.avatarModelId, avatarModels.id))
}

function attachFacts(patients: PatientWithModel[], facts: PatientFact[]): PatientWithFacts[] {
  const factsByPatient = new Map<string, PatientFact[]>()
  for (const fact of facts) {
    const patientFacts = factsByPatient.get(fact.patientId) ?? []
    patientFacts.push(fact)
    factsByPatient.set(fact.patientId, patientFacts)
  }
  return patients.map((patient) => withFacts(patient, factsByPatient.get(patient.id) ?? []))
}

export function listPatients(database: AppDatabase): PatientWithFacts[] {
  const patientRows = selectPatients(database)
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
  const patient = selectPatients(database).where(eq(patients.id, id)).get()
  if (!patient) return undefined
  const facts = database
    .select()
    .from(patientFacts)
    .where(eq(patientFacts.patientId, id))
    .orderBy(asc(patientFacts.kind), asc(patientFacts.position))
    .all()
  return withFacts(patient, facts)
}
