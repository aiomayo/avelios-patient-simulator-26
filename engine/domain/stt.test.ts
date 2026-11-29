import { describe, expect, it } from 'vitest'
import { PATIENT_CASES } from '~engine/config/cases'
import { COMMON_VOCABULARY, MAX_VOCABULARY_TERMS } from '~engine/config/voice'
import { buildSttPrompt, buildSttVocabulary } from '~engine/domain/stt'

describe('buildSttVocabulary', () => {
  it('falls back to the common terms without a case', () => {
    expect(buildSttVocabulary()).toEqual([...COMMON_VOCABULARY])
  })

  it('puts case terms and the patient name before the common terms', () => {
    const terms = buildSttVocabulary({ name: 'Eleanor Whitfield', vocabulary: ['polymyalgia'] })
    expect(terms.slice(0, 3)).toEqual(['polymyalgia', 'Eleanor', 'Whitfield'])
    expect(terms).toContain('metformin')
  })

  it('removes duplicates regardless of case', () => {
    const terms = buildSttVocabulary({ name: 'Ann', vocabulary: ['Ramipril', ' ramipril ', ''] })
    expect(terms.filter((term) => term.toLowerCase() === 'ramipril')).toEqual(['Ramipril'])
  })

  it('never exceeds the term limit and keeps the case terms', () => {
    const vocabulary = Array.from({ length: 80 }, (_, index) => `term${index}`)
    const terms = buildSttVocabulary({ name: 'Ann Lee', vocabulary })
    expect(terms).toHaveLength(MAX_VOCABULARY_TERMS)
    expect(terms[0]).toBe('term0')
  })

  it('covers every drug named in the facts of each case', () => {
    for (const patientCase of PATIENT_CASES) {
      const terms = buildSttVocabulary(patientCase).map((term) => term.toLowerCase())
      const facts = patientCase.facts
        .map((fact) => fact.text)
        .join(' ')
        .toLowerCase()
      for (const drug of COMMON_VOCABULARY) {
        if (facts.includes(drug)) expect(terms).toContain(drug)
      }
    }
  })
})

describe('buildSttPrompt', () => {
  it('joins the terms into one sentence', () => {
    expect(buildSttPrompt(['ramipril', 'metformin'])).toBe('ramipril, metformin.')
  })

  it('returns nothing for an empty list', () => {
    expect(buildSttPrompt([])).toBeUndefined()
  })
})
