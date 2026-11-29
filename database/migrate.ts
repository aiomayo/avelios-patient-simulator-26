import { resolve } from 'node:path'
import { readMigrationFiles } from 'drizzle-orm/migrator'
import type { Database } from './client'

export const MIGRATIONS_FOLDER = resolve(process.cwd(), 'drizzle')

export function ensurePersonaFactTransparency(database: Database): void {
  const { $client } = database
  const personaLineColumns = $client.prepare("PRAGMA table_info('persona_line')").all() as Array<{ name: string }>
  if (personaLineColumns.length > 0 && personaLineColumns.some((column) => column.name === 'transparency') === false) {
    $client.exec('ALTER TABLE persona_line ADD COLUMN transparency real NOT NULL DEFAULT 1')
  }
}

export function migrateDatabase(database: Database): void {
  const migrations = readMigrationFiles({ migrationsFolder: MIGRATIONS_FOLDER })
  const { $client } = database

  $client
    .transaction(() => {
      $client.exec(
        'CREATE TABLE IF NOT EXISTS __drizzle_migrations (id SERIAL PRIMARY KEY, hash text NOT NULL, created_at numeric)',
      )
      const find = $client.prepare<[number], { hash: string }>(
        'SELECT hash FROM __drizzle_migrations WHERE created_at = ?',
      )
      const record = $client.prepare(
        'INSERT INTO __drizzle_migrations (hash, created_at) VALUES (?, ?)',
      )

      // Parallel branches can leave gaps before the newest recorded migration.
      for (const migration of migrations) {
        const applied = find.get(migration.folderMillis)
        if (applied) {
          if (applied.hash !== migration.hash) {
            throw new Error(
              `Database migration ${migration.folderMillis} differs from the applied migration`,
            )
          }
          continue
        }
        for (const statement of migration.sql) $client.exec(statement)
        record.run(migration.hash, migration.folderMillis)
      }

      ensurePersonaFactTransparency(database)
    })
    .immediate()
}
