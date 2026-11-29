import {
  type CaseAdmission,
  CaseAdmissionSchema,
  type CaseSummary,
  CaseSummarySchema,
  type PatientCase,
} from '../schemas/case'

export function toCaseSummary(patientCase: PatientCase): CaseSummary {
  return CaseSummarySchema.parse(patientCase)
}

export function toCaseAdmission(patientCase: PatientCase): CaseAdmission {
  return CaseAdmissionSchema.parse({
    complaint: patientCase.complaint,
    triageNote: patientCase.triageNote,
    background: patientCase.checklist
      .filter((item) => item.category === 'background' && item.showInInterview)
      .map((item) => item.label),
  })
}
