import { fileURLToPath } from 'node:url'
import { migrate } from 'drizzle-orm/better-sqlite3/migrator'
import type { AppDatabase } from './client'

const DEFAULT_MIGRATIONS_FOLDER = fileURLToPath(new URL('../../drizzle', import.meta.url))

export function migrateDatabase(
  database: AppDatabase,
  migrationsFolder = DEFAULT_MIGRATIONS_FOLDER,
): void {
  migrate(database, { migrationsFolder })
}
