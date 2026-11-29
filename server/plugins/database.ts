import { getDatabase } from '~database/client'
import { seedMedications, seedPersonaMedications } from '~database/medications'
import { migrateDatabase } from '~database/migrate'
import { seedPersonas } from '~database/personas'
import { PATIENT_CASES } from '~engine/config/cases'
import { MEDICATIONS } from '~engine/config/medications'

export default defineNitroPlugin((nitroApp) => {
  const database = getDatabase()
  migrateDatabase(database)
  seedMedications(database, MEDICATIONS)
  const seeded = seedPersonas(database, PATIENT_CASES)
  if (seeded > 0) console.info(`Seeded ${seeded} default personas`)
  const linked = seedPersonaMedications(database, PATIENT_CASES)
  if (linked > 0) console.info(`Linked medications to ${linked} personas`)
  nitroApp.hooks.hook('close', () => database.$client.close())
})
