import { afterEach, describe, expect, it } from 'vitest'
import { count } from 'drizzle-orm'
import { createAppDatabase, type AppDatabase } from './client'
import { migrateDatabase } from './migrate'
import { patientFacts, patients } from './schema'
import { loadPatientSeed, seedPatients } from './seed'

let database: AppDatabase | undefined

afterEach(() => {
  database?.$client.close()
})

describe('patient seed', () => {
  it('loads and normalizes the JSON seed', async () => {
    const patients = await loadPatientSeed()

    expect(patients).toHaveLength(6)
    expect(patients.find(({ id }) => id === 'steffan-flu')?.['pre-existing_conditions']).toEqual([
      {
        content: 'knee surgery two years ago',
        transparency: 0.2,
        importance: 0,
      },
    ])
  })

  it('seeds the database idempotently', async () => {
    database = createAppDatabase(':memory:')
    migrateDatabase(database)
    const patientSeed = await loadPatientSeed()

    const first = seedPatients(database, patientSeed)
    const second = seedPatients(database, patientSeed)

    expect(second).toEqual(first)
    expect(database.select({ count: count() }).from(patients).get()?.count).toBe(first.patients)
    expect(database.select({ count: count() }).from(patientFacts).get()?.count).toBe(first.facts)
  })
})
