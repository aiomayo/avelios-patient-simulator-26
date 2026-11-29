import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { PATIENT_CASES } from '../engine/config/cases'
import { MEDICATIONS } from '../engine/config/medications'
import type { PatientCase } from '../engine/schemas/case'
import { type Database, openDatabase } from './client'
import { seedMedications } from './medications'
import { migrateDatabase } from './migrate'
import { findPersona, listPersonas, removePersona, savePersona, seedPersonas } from './personas'

let database: Database

beforeEach(() => {
  database = openDatabase(':memory:')
  migrateDatabase(database)
  seedMedications(database, MEDICATIONS)
})

afterEach(() => {
  database.$client.close()
})

const [first, second] = PATIENT_CASES as [PatientCase, PatientCase, ...PatientCase[]]

describe('seedPersonas', () => {
  it('fills an empty database with the defaults in order', () => {
    expect(seedPersonas(database, PATIENT_CASES)).toBe(PATIENT_CASES.length)
    expect(listPersonas(database)).toEqual(PATIENT_CASES)
  })

  it('leaves a database that already has personas alone', () => {
    seedPersonas(database, PATIENT_CASES)
    removePersona(database, first.id)

    expect(seedPersonas(database, PATIENT_CASES)).toBe(0)
    expect(findPersona(database, first.id)).toBeUndefined()
  })
})

describe('savePersona', () => {
  it('adds a new persona after the existing ones', () => {
    savePersona(database, second)
    savePersona(database, first)

    expect(listPersonas(database).map(({ id }) => id)).toEqual([second.id, first.id])
  })

  it('replaces every field and list of an existing persona', () => {
    savePersona(database, first)
    const { vocabulary: _vocabulary, ...withoutVocabulary } = first
    const edited: PatientCase = {
      ...withoutVocabulary,
      name: 'Edited Name',
      avatar: { ...first.avatar, mood: 'sad' },
      facts: [{ text: 'only fact', transparency: 0.5 }],
      differentials: [],
      vitals: first.vitals.slice(0, 1).map((vital) => ({ ...vital, indicated: !vital.indicated })),
      checklist: [{ id: 'greet', category: 'rapport', label: 'Greets the patient' }],
      medications: [{ id: 'morphine', role: 'avoid', rationale: 'Edited rationale.' }],
    }

    savePersona(database, edited)

    expect(findPersona(database, first.id)).toEqual(edited)
    expect(listPersonas(database)).toHaveLength(1)
  })

  it('stores an uploaded voice sample and clears it again', () => {
    savePersona(database, { ...first, voiceSample: 'doom.wav' })
    expect(findPersona(database, first.id)?.voiceSample).toBe('doom.wav')

    savePersona(database, first)
    expect(findPersona(database, first.id)).toEqual(first)
  })

  it('writes nothing when a value breaks a constraint', () => {
    savePersona(database, first)

    expect(() =>
      savePersona(database, { ...first, age: 0, facts: [{ text: 'changed', transparency: 0.5 }] }),
    ).toThrow()
    expect(findPersona(database, first.id)).toEqual(first)
  })

  it('stores and clears interview visibility on individual background checklist items', () => {
    const edited: PatientCase = {
      ...first,
      checklist: first.checklist.map((item) =>
        item.id === 'meds' ? { ...item, showInInterview: true } : item,
      ),
    }

    savePersona(database, edited)
    expect(findPersona(database, first.id)).toEqual(edited)
    expect(edited.checklist.find((item) => item.id === 'meds')?.showInInterview).toBe(true)

    savePersona(database, first)
    expect(findPersona(database, first.id)).toEqual(first)
  })
})

describe('removePersona', () => {
  it('deletes the persona with its lists and reports whether it existed', () => {
    savePersona(database, first)

    expect(removePersona(database, first.id)).toBe(true)
    expect(removePersona(database, first.id)).toBe(false)
    for (const table of ['persona_line', 'persona_medication']) {
      expect(database.$client.prepare(`SELECT count(*) AS total FROM ${table}`).get()).toEqual({
        total: 0,
      })
    }
  })
})

describe('findPersona', () => {
  it('returns undefined for an unknown id', () => {
    expect(findPersona(database, 'nobody')).toBeUndefined()
  })
})
