import { type CaseSummary, CaseSummarySchema, type PatientCase } from '../schemas/case'

export function toCaseSummary(patientCase: PatientCase): CaseSummary {
  return CaseSummarySchema.parse(patientCase)
}
