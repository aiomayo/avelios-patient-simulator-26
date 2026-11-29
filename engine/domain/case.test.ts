import { describe, expect, it } from 'vitest'
import { PATIENT_CASES } from '~engine/config/cases'
import { toCaseAdmission, toCaseSummary } from '~engine/domain/case'
import { CaseAdmissionSchema, PatientCaseSchema } from '~engine/schemas/case'
import { INSTRUMENT_IDS } from '~engine/schemas/instrument'

describe('patient cases', () => {
  it('are all valid and have unique ids', () => {
    for (const patientCase of PATIENT_CASES) {
      expect(() => PatientCaseSchema.parse(patientCase)).not.toThrow()
    }
    const ids = PATIENT_CASES.map((patientCase) => patientCase.id)
    expect(new Set(ids).size).toBe(ids.length)
  })

  it('have exactly one vital per instrument', () => {
    for (const patientCase of PATIENT_CASES) {
      expect(patientCase.vitals.map((vital) => vital.instrument).sort()).toEqual(
        [...INSTRUMENT_IDS].sort(),
      )
    }
  })

  it('have unique checklist ids within each case', () => {
    for (const patientCase of PATIENT_CASES) {
      const ids = patientCase.checklist.map((item) => item.id)
      expect(new Set(ids).size).toBe(ids.length)
    }
  })
})

describe('toCaseAdmission', () => {
  it('exposes only the presenting complaint, triage note and checked background items', () => {
    const patientCase = {
      ...PATIENT_CASES[0]!,
      checklist: PATIENT_CASES[0]!.checklist.map((item) => ({
        ...item,
        showInInterview: item.category !== 'background' || item.id === 'meds',
      })),
    }
    const admission = toCaseAdmission(patientCase)
    expect(CaseAdmissionSchema.parse(admission)).toEqual(admission)
    expect(admission).toEqual({
      complaint: patientCase.complaint,
      triageNote: patientCase.triageNote,
      background: ['Medication and allergies'],
    })
    expect(toCaseAdmission(PATIENT_CASES[0]!).background).toEqual([])
  })
})

describe('toCaseSummary', () => {
  it('keeps the id and avatar of each case', () => {
    for (const patientCase of PATIENT_CASES) {
      const summary = toCaseSummary(patientCase)
      expect(summary.id).toBe(patientCase.id)
      expect(summary.avatar).toEqual(patientCase.avatar)
    }
  })

  it('does not leak the complaint, vitals, diagnosis, facts or checklist', () => {
    for (const patientCase of PATIENT_CASES) {
      const keys = Object.keys(toCaseSummary(patientCase))
      for (const hidden of [
        'complaint',
        'quote',
        'triageNote',
        'background',
        'vitals',
        'diagnosis',
        'differentials',
        'teachingPoint',
        'facts',
        'concern',
        'checklist',
      ]) {
        expect(keys).not.toContain(hidden)
      }
    }
  })
})
