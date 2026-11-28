import { afterEach, describe, expect, it } from 'vitest'
import { count, eq } from 'drizzle-orm'
import { createAppDatabase, type AppDatabase } from './client'
import { migrateDatabase } from './migrate'
import { findPatient, listPatients } from './patients'
import { avatarModels, patientFacts, patients } from './schema'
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
    const modelFiles = ['avatarsdk.glb', 'avaturn.glb', 'mpfb.glb']

    const first = seedPatients(database, patientSeed, modelFiles)
    const originalModels = database.select().from(avatarModels).all()
    const second = seedPatients(database, patientSeed, modelFiles)

    expect(second).toEqual(first)
    expect(database.select({ count: count() }).from(patients).get()?.count).toBe(first.patients)
    expect(database.select({ count: count() }).from(patientFacts).get()?.count).toBe(first.facts)
    expect(database.select().from(avatarModels).all()).toEqual(originalModels)
    expect(originalModels).toHaveLength(3)
    expect(listPatients(database).every(({ avatarModel }) => avatarModel !== null)).toBe(true)
    expect(findPatient(database, 'sara-sunstroke')?.avatarModel).toMatchObject({
      fileName: 'avaturn.glb',
      url: '/static/avatars/avaturn.glb',
    })

    database.delete(avatarModels).where(eq(avatarModels.fileName, 'avaturn.glb')).run()
    expect(findPatient(database, 'sara-sunstroke')?.avatarModel).toBeNull()
  })

  it('rolls back the seed if a patient references a model that was not copied', async () => {
    const testDatabase = createAppDatabase(':memory:')
    database = testDatabase
    migrateDatabase(testDatabase)
    const patientSeed = await loadPatientSeed()

    expect(() => seedPatients(testDatabase, patientSeed, ['mpfb.glb'])).toThrow(
      'No copied avatar model',
    )
    expect(testDatabase.select({ count: count() }).from(avatarModels).get()?.count).toBe(0)
    expect(testDatabase.select({ count: count() }).from(patients).get()?.count).toBe(0)
  })
})
