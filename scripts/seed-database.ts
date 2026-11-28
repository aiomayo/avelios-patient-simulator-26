import { fileURLToPath } from 'node:url'
import { getDatabase, resolveDatabasePath } from '../server/database/client'
import { migrateDatabase } from '../server/database/migrate'
import { loadPatientSeed, seedPatients } from '../server/database/seed'
import { avatarFilesDirectory } from '../server/files/avatars'
import { copySeedAvatarModels } from './seed-avatar-models'

const patients = await loadPatientSeed()
const avatarDirectory = avatarFilesDirectory()
const modelFiles = await copySeedAvatarModels(
  fileURLToPath(new URL('../public/avatars/', import.meta.url)),
  avatarDirectory,
  patients.map((patient) => patient.avatar_model),
)

const database = await getDatabase()

try {
  migrateDatabase(database)
  const result = seedPatients(database, patients, modelFiles)
  console.log(`Copied ${modelFiles.length} avatar models into ${avatarDirectory}`)
  console.log(
    `Seeded ${result.patients} patients and ${result.facts} facts into ${resolveDatabasePath()}`,
  )
} finally {
  database.$client.close()
}
