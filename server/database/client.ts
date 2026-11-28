import { mkdir } from 'node:fs/promises'
import { dirname, isAbsolute, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import Database from 'better-sqlite3'
import { drizzle, type BetterSQLite3Database } from 'drizzle-orm/better-sqlite3'
import * as schema from './schema'

const DEFAULT_DATABASE_PATH = resolve(process.cwd(), '.data/vip.sqlite')

export type AppDatabase = BetterSQLite3Database<typeof schema> & { $client: Database.Database }

export function resolveDatabasePath(value = process.env.DATABASE_URL): string {
  const configuredPath = value?.trim()
  if (!configuredPath) return DEFAULT_DATABASE_PATH
  if (configuredPath === ':memory:') return configuredPath
  if (configuredPath.startsWith('file:')) return fileURLToPath(configuredPath)
  return isAbsolute(configuredPath) ? configuredPath : resolve(process.cwd(), configuredPath)
}

export function createAppDatabase(database = resolveDatabasePath()): AppDatabase {
  const sqlite = new Database(database)
  sqlite.pragma('foreign_keys = ON')
  if (database !== ':memory:') sqlite.pragma('journal_mode = WAL')
  return drizzle(sqlite, { schema })
}

let databasePromise: Promise<AppDatabase> | undefined

export function getDatabase(): Promise<AppDatabase> {
  if (!databasePromise) {
    databasePromise = (async () => {
      const database = resolveDatabasePath()
      if (database !== ':memory:') await mkdir(dirname(database), { recursive: true })
      return createAppDatabase(database)
    })().catch((error: unknown) => {
      databasePromise = undefined
      throw error
    })
  }
  return databasePromise
}
