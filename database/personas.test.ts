import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { PATIENT_CASES } from '../engine/config/cases'
import type { PatientCase } from '../engine/schemas/case'
import { type Database, openDatabase } from './client'
import { migrateDatabase } from './migrate'
import { findPersona, listPersonas, removePersona, savePersona, seedPersonas } from './personas'

let database: Database

beforeEach(() => {
  database = openDatabase(':memory:')
  migrateDatabase(database)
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
      facts: ['only fact'],
      differentials: [],
      vitals: first.vitals.slice(0, 1).map((vital) => ({ ...vital, indicated: !vital.indicated })),
      checklist: [{ id: 'greet', category: 'rapport', label: 'Greets the patient' }],
    }

    savePersona(database, edited)

    expect(findPersona(database, first.id)).toEqual(edited)
    expect(listPersonas(database)).toHaveLength(1)
  })

  it('writes nothing when a value breaks a constraint', () => {
    savePersona(database, first)

    expect(() => savePersona(database, { ...first, age: 0, facts: ['changed'] })).toThrow()
    expect(findPersona(database, first.id)).toEqual(first)
  })

  it('stores and clears chart history independently of interview facts', () => {
    savePersona(database, { ...first, chartHistory: 'Previous surgery documented.' })
    expect(findPersona(database, first.id)?.chartHistory).toBe('Previous surgery documented.')

    const { chartHistory: _chartHistory, ...withoutHistory } = first
    savePersona(database, withoutHistory)
    expect(findPersona(database, first.id)).toEqual(withoutHistory)
  })
})

describe('removePersona', () => {
  it('deletes the persona with its lists and reports whether it existed', () => {
    savePersona(database, first)

    expect(removePersona(database, first.id)).toBe(true)
    expect(removePersona(database, first.id)).toBe(false)
    expect(database.$client.prepare('SELECT count(*) AS total FROM persona_line').get()).toEqual({
      total: 0,
    })
  })
})

describe('findPersona', () => {
  it('returns undefined for an unknown id', () => {
    expect(findPersona(database, 'nobody')).toBeUndefined()
  })
})
