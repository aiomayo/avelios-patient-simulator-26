import { PATIENT_CASES } from '../config/cases'
import { type CaseSummary, CaseSummarySchema, type PatientCase } from '../schemas/case'

export function getCase(id: string | undefined | null): PatientCase | undefined {
  if (!id) return undefined
  return PATIENT_CASES.find((patientCase) => patientCase.id === id)
}

export function toCaseSummary(patientCase: PatientCase): CaseSummary {
  return CaseSummarySchema.parse(patientCase)
}

export function listCaseSummaries(): CaseSummary[] {
  return PATIENT_CASES.map(toCaseSummary)
}
