import { getDatabase, resolveDatabasePath } from '../server/database/client'
import { migrateDatabase } from '../server/database/migrate'

const database = await getDatabase()

try {
  migrateDatabase(database)
  console.log(`Applied Drizzle migrations to ${resolveDatabasePath()}`)
} finally {
  database.$client.close()
}
