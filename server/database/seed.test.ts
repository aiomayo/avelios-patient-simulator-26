import { afterEach, describe, expect, it } from 'vitest'
import type { DataSource } from 'typeorm'
import { createAppDataSource } from './data-source'
import { PatientFactEntity } from './entities/patient-fact'
import { PatientEntity } from './entities/patient'
import { loadPatientSeed, seedPatients } from './seed'

let dataSource: DataSource | undefined

afterEach(async () => {
  if (dataSource?.isInitialized) await dataSource.destroy()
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
    dataSource = await createAppDataSource(':memory:').initialize()
    const patients = await loadPatientSeed()

    const first = await seedPatients(dataSource, patients)
    const second = await seedPatients(dataSource, patients)

    expect(second).toEqual(first)
    expect(await dataSource.getRepository(PatientEntity).count()).toBe(first.patients)
    expect(await dataSource.getRepository(PatientFactEntity).count()).toBe(first.facts)
  })
})
