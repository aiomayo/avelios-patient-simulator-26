import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { PATIENT_CASES } from '../engine/config/cases'
import { MEDICATIONS } from '../engine/config/medications'
import type { PatientCase } from '../engine/schemas/case'
import { type Database, openDatabase } from './client'
import { listMedications, seedMedications, seedPersonaMedications } from './medications'
import { migrateDatabase } from './migrate'
import { findPersona, savePersona } from './personas'

let database: Database

beforeEach(() => {
  database = openDatabase(':memory:')
  migrateDatabase(database)
})

afterEach(() => {
  database.$client.close()
})

const [first, second] = PATIENT_CASES as [PatientCase, PatientCase, ...PatientCase[]]

function countLinks(): number {
  const row = database.$client.prepare('SELECT count(*) AS total FROM persona_medication').get()
  return (row as { total: number }).total
}

describe('seedMedications', () => {
  it('writes the catalogue in order and can run again', () => {
    expect(seedMedications(database, MEDICATIONS)).toBe(MEDICATIONS.length)
    expect(seedMedications(database, MEDICATIONS)).toBe(MEDICATIONS.length)
    expect(listMedications(database)).toEqual(MEDICATIONS)
  })

  it('updates rows that changed in the catalogue', () => {
    seedMedications(database, MEDICATIONS)
    const renamed = MEDICATIONS.map((medication, index) =>
      index === 0 ? { ...medication, name: 'Renamed', image: null } : medication,
    )
    seedMedications(database, renamed)
    expect(listMedications(database)[0]).toMatchObject({ name: 'Renamed', image: null })
  })
})

describe('seedPersonaMedications', () => {
  beforeEach(() => {
    seedMedications(database, MEDICATIONS)
  })

  it('links the seed personas that exist and only fills an empty table', () => {
    savePersona(database, { ...first, medications: [] })
    savePersona(database, { ...second, medications: [] })

    expect(seedPersonaMedications(database, PATIENT_CASES)).toBe(2)
    expect(findPersona(database, first.id)?.medications).toEqual(first.medications)
    expect(findPersona(database, second.id)?.medications).toEqual(second.medications)

    const links = countLinks()
    expect(seedPersonaMedications(database, PATIENT_CASES)).toBe(0)
    expect(countLinks()).toBe(links)
  })

  it('keeps the links an author saved', () => {
    const edited: PatientCase = {
      ...first,
      medications: [{ id: 'morphine', role: 'indicated', rationale: 'Pain relief.' }],
    }
    savePersona(database, edited)

    expect(seedPersonaMedications(database, PATIENT_CASES)).toBe(0)
    expect(findPersona(database, first.id)?.medications).toEqual(edited.medications)
  })
})
