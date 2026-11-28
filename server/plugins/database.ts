import { getDatabase } from '~database/client'
import { migrateDatabase } from '~database/migrate'
import { seedPersonas } from '~database/personas'
import { PATIENT_CASES } from '~engine/config/cases'

export default defineNitroPlugin((nitroApp) => {
  const database = getDatabase()
  migrateDatabase(database)
  const seeded = seedPersonas(database, PATIENT_CASES)
  if (seeded > 0) console.info(`Seeded ${seeded} default personas`)
  nitroApp.hooks.hook('close', () => database.$client.close())
})
