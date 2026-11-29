import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { migrate } from 'drizzle-orm/better-sqlite3/migrator'
import { expect, it } from 'vitest'
import { openDatabase } from './client'
import { MIGRATIONS_FOLDER, migrateDatabase } from './migrate'

it('fills migration gaps in a database created on the patient file branch', () => {
  const folder = mkdtempSync(join(tmpdir(), 'vip-migrations-'))
  const database = openDatabase(':memory:')
  const featureTags = [
    '0000_personas',
    '0003_persona-chart-history',
    '0004_persona-background-visibility',
    '0005_checklist-background-visibility',
  ]

  try {
    const journal = JSON.parse(
      readFileSync(join(MIGRATIONS_FOLDER, 'meta', '_journal.json'), 'utf8'),
    ) as { entries: { tag: string }[] }
    const entries = journal.entries.filter(({ tag }) => featureTags.includes(tag))
    mkdirSync(join(folder, 'meta'))
    writeFileSync(join(folder, 'meta', '_journal.json'), JSON.stringify({ ...journal, entries }))
    for (const { tag } of entries) {
      copyFileSync(join(MIGRATIONS_FOLDER, `${tag}.sql`), join(folder, `${tag}.sql`))
    }
    migrate(database, { migrationsFolder: folder })

    migrateDatabase(database)
    migrateDatabase(database)

    const { $client } = database
    for (const table of ['interview_session', 'medication', 'persona_medication']) {
      expect($client.prepare('SELECT name FROM sqlite_schema WHERE name = ?').get(table)).toEqual({
        name: table,
      })
    }
    expect($client.prepare('SELECT count(*) AS total FROM __drizzle_migrations').get()).toEqual({
      total: journal.entries.length,
    })
  } finally {
    database.$client.close()
    rmSync(folder, { recursive: true, force: true })
  }
})
