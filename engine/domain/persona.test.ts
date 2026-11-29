import { describe, expect, it } from 'vitest'
import { PATIENT_CASES } from '~engine/config/cases'
import { blankCase, caseIdFromName, caseIssues, tidyCase, uniqueSlug } from '~engine/domain/persona'
import { INSTRUMENT_IDS } from '~engine/schemas/instrument'

describe('blankCase', () => {
  it('has one vital per instrument and one line to start writing on', () => {
    const blank = blankCase()
    expect(blank.vitals.map((vital) => vital.instrument)).toEqual([...INSTRUMENT_IDS])
    expect(blank.facts).toEqual([{ text: '', transparency: 0.5 }])
    expect(blank.checklist).toHaveLength(1)
  })

  it('returns a fresh object each time', () => {
    const first = blankCase()
    first.facts.push({ text: 'changed', transparency: 0.5 })
    first.avatar.mood = 'angry'
    expect(blankCase().facts).toEqual([{ text: '', transparency: 0.5 }])
    expect(blankCase().avatar.mood).toBe('neutral')
  })
})

describe('uniqueSlug', () => {
  it('lowercases, strips accents and joins words with dashes', () => {
    expect(uniqueSlug('  Jürgen  Müller-Østby! ', [], 'x')).toBe('jurgen-muller-stby')
  })

  it('uses the fallback when nothing usable is left', () => {
    expect(uniqueSlug(' ?? ', [], 'patient')).toBe('patient')
  })

  it('numbers a slug that is already taken', () => {
    expect(uniqueSlug('item', ['item'], 'x')).toBe('item-2')
    expect(uniqueSlug('item', ['item', 'item-2'], 'x')).toBe('item-3')
  })
})

describe('caseIdFromName', () => {
  it('derives the id from the name', () => {
    expect(caseIdFromName('Robert Hayes', [])).toBe('robert-hayes')
  })

  it('never returns an empty id', () => {
    expect(caseIdFromName('', ['patient'])).toBe('patient-2')
  })
})

describe('tidyCase', () => {
  it('trims text and drops blank lines', () => {
    const draft = blankCase()
    draft.name = '  Ada Lovelace '
    draft.facts = [
      { text: ' first ', transparency: 0.5 },
      { text: '', transparency: 0.5 },
      { text: '   ', transparency: 0.5 },
    ]
    draft.differentials = ['', ' gastritis ']
    draft.checklist.push({ id: 'item-2', category: 'complaint', label: ' Asks about onset ' })
    const tidy = tidyCase(draft)
    expect(tidy.name).toBe('Ada Lovelace')
    expect(tidy.facts).toEqual([{ text: 'first', transparency: 0.5 }])
    expect(tidy.differentials).toEqual(['gastritis'])
    expect(tidy.checklist).toEqual([
      { id: 'item-2', category: 'complaint', label: 'Asks about onset' },
    ])
  })

  it('omits an empty vocabulary and keeps a filled one', () => {
    const draft = blankCase()
    expect('vocabulary' in tidyCase(draft)).toBe(false)
    draft.vocabulary = [' amlodipine ', '']
    expect(tidyCase(draft).vocabulary).toEqual(['amlodipine'])
  })

  it('does not change the draft', () => {
    const draft = blankCase()
    draft.name = ' Ada '
    tidyCase(draft)
    expect(draft.name).toBe(' Ada ')
    expect(draft.facts).toEqual([{ text: '', transparency: 0.5 }])
  })

  it('leaves the existing cases as they are', () => {
    for (const patientCase of PATIENT_CASES) {
      expect(tidyCase(patientCase)).toEqual(patientCase)
    }
  })
})

describe('caseIssues', () => {
  it('finds nothing wrong with the existing cases', () => {
    for (const patientCase of PATIENT_CASES) {
      expect(caseIssues(patientCase)).toEqual([])
    }
  })

  it('lists the blank fields of a new file once each', () => {
    const issues = caseIssues(tidyCase({ ...blankCase(), id: 'patient' }))
    expect(issues).toContain('name')
    expect(issues).toContain('avatar.model')
    expect(issues).toContain('facts')
    expect(issues).toContain('checklist')
    expect(issues).toContain('vitals.0.value')
    expect(issues).not.toContain('id')
    expect(issues).not.toContain('differentials')
    expect(new Set(issues).size).toBe(issues.length)
  })

  it('reports a number field that was cleared', () => {
    const draft = { ...PATIENT_CASES[0]!, age: Number.NaN }
    expect(caseIssues(draft)).toEqual(['age'])
  })
})
