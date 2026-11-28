import { resolve } from 'node:path'
import { migrate } from 'drizzle-orm/better-sqlite3/migrator'
import type { Database } from './client'

export const MIGRATIONS_FOLDER = resolve(process.cwd(), 'drizzle')

export function migrateDatabase(database: Database): void {
  migrate(database, { migrationsFolder: MIGRATIONS_FOLDER })
}
