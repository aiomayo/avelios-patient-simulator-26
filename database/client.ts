import { mkdirSync } from 'node:fs'
import { dirname } from 'node:path'
import Sqlite from 'better-sqlite3'
import { type BetterSQLite3Database, drizzle } from 'drizzle-orm/better-sqlite3'
import { resolveDatabasePath } from '../engine/domain/database'

export type Database = BetterSQLite3Database & { $client: Sqlite.Database }

const IN_MEMORY = ':memory:'

export function openDatabase(path: string): Database {
  if (path !== IN_MEMORY) mkdirSync(dirname(path), { recursive: true })
  const client = new Sqlite(path)
  client.pragma('foreign_keys = ON')
  client.pragma('busy_timeout = 5000')
  if (path !== IN_MEMORY) client.pragma('journal_mode = WAL')
  return drizzle({ client })
}

let shared: Database | undefined

export function getDatabase(): Database {
  shared ??= openDatabase(resolveDatabasePath(process.env))
  return shared
}
