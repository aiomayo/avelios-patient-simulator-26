import { getDatabase, resolveDatabasePath } from '../server/database/client'
import { migrateDatabase } from '../server/database/migrate'
import { loadPatientSeed, seedPatients } from '../server/database/seed'

const database = await getDatabase()

try {
  migrateDatabase(database)
  const result = seedPatients(database, await loadPatientSeed())
  console.log(
    `Seeded ${result.patients} patients and ${result.facts} facts into ${resolveDatabasePath()}`,
  )
} finally {
  database.$client.close()
}
