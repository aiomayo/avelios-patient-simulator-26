import { getDataSource, resolveDatabasePath } from '../server/database/data-source'
import { loadPatientSeed, seedPatients } from '../server/database/seed'

const dataSource = await getDataSource()

try {
  const result = await seedPatients(dataSource, await loadPatientSeed())
  console.log(
    `Seeded ${result.patients} patients and ${result.facts} facts into ${resolveDatabasePath()}`,
  )
} finally {
  await dataSource.destroy()
}
