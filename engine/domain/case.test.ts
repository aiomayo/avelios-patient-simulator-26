import { describe, expect, it } from 'vitest'
import { PATIENT_CASES } from '~engine/config/cases'
import { getCase, listCaseSummaries } from '~engine/domain/case'
import { PatientCaseSchema } from '~engine/schemas/case'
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

describe('getCase', () => {
  it('finds a case by id', () => {
    expect(getCase('chest-pain')?.name).toBe('Robert Hayes')
  })

  it('returns undefined for unknown or missing ids', () => {
    expect(getCase('nope')).toBeUndefined()
    expect(getCase(undefined)).toBeUndefined()
    expect(getCase('')).toBeUndefined()
  })
})

describe('listCaseSummaries', () => {
  it('returns one summary per case', () => {
    expect(listCaseSummaries().map((summary) => summary.id)).toEqual(
      PATIENT_CASES.map((patientCase) => patientCase.id),
    )
  })

  it('carries the avatar of each case', () => {
    for (const summary of listCaseSummaries()) {
      expect(summary.avatar).toEqual(getCase(summary.id)?.avatar)
    }
  })

  it('does not leak the complaint, vitals, diagnosis, facts or checklist', () => {
    for (const summary of listCaseSummaries()) {
      const keys = Object.keys(summary)
      for (const hidden of [
        'complaint',
        'quote',
        'triageNote',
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
