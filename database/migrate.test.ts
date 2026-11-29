import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { migrate } from 'drizzle-orm/better-sqlite3/migrator'
import { expect, it } from 'vitest'
import { PATIENT_CASES } from '../engine/config/cases'
import { MEDICATIONS } from '../engine/config/medications'
import type { AvatarRig } from '../engine/schemas/avatar'
import { type Database, openDatabase } from './client'
import { seedMedications } from './medications'
import { MIGRATIONS_FOLDER, migrateDatabase } from './migrate'
import { listPersonas, savePersona } from './personas'

const journal = JSON.parse(
  readFileSync(join(MIGRATIONS_FOLDER, 'meta', '_journal.json'), 'utf8'),
) as { entries: { tag: string }[] }

function migrateOnly(database: Database, folder: string, keep: (tag: string) => boolean): void {
  const entries = journal.entries.filter(({ tag }) => keep(tag))
  mkdirSync(join(folder, 'meta'))
  writeFileSync(join(folder, 'meta', '_journal.json'), JSON.stringify({ ...journal, entries }))
  for (const { tag } of entries) {
    copyFileSync(join(MIGRATIONS_FOLDER, `${tag}.sql`), join(folder, `${tag}.sql`))
  }
  migrate(database, { migrationsFolder: folder })
}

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
    migrateOnly(database, folder, (tag) => featureTags.includes(tag))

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

it('moves seed personas to their own models and others off the deleted ones', () => {
  const folder = mkdtempSync(join(tmpdir(), 'vip-migrations-'))
  const database = openDatabase(':memory:')
  const previous: Record<string, { model: string; rig: AvatarRig }> = {
    'gertrud-heart-attack': { model: 'mpfb.glb', rig: 'mpfb' },
    'steffan-flu': { model: 'avatarsdk.glb', rig: 'avatarsdk' },
    'sara-sunstroke': { model: 'avaturn.glb', rig: 'avaturn' },
    'juergen-stroke': { model: 'own-juergen.glb', rig: 'avaturn' },
  }
  const [female, male] = [
    PATIENT_CASES.find(({ sex }) => sex === 'female'),
    PATIENT_CASES.find(({ sex }) => sex === 'male'),
  ]

  try {
    migrateOnly(database, folder, (tag) => tag !== '0007_unique-avatar-models')
    seedMedications(database, MEDICATIONS)
    for (const persona of PATIENT_CASES) {
      savePersona(database, {
        ...persona,
        avatar: { ...persona.avatar, ...previous[persona.id] },
      })
    }
    if (!female || !male) throw new Error('seed lacks a female or male persona')
    savePersona(database, {
      ...female,
      id: 'anna',
      avatar: { ...female.avatar, model: 'avaturn.glb', rig: 'avaturn' },
    })
    savePersona(database, {
      ...male,
      id: 'max',
      avatar: { ...male.avatar, model: 'mpfb.glb', rig: 'mpfb' },
    })

    migrateDatabase(database)

    const avatars = Object.fromEntries(
      listPersonas(database).map(({ id, avatar }) => [id, `${avatar.model} ${avatar.rig}`]),
    )
    expect(avatars).toMatchObject({
      'gertrud-heart-attack': 'gertrud.glb mpfb',
      'steffan-flu': 'steffan.glb mpfb',
      'sara-sunstroke': 'sara.glb mpfb',
      'juergen-stroke': 'own-juergen.glb avaturn',
      'tom-hypoglycemic': 'avatarsdk.glb avatarsdk',
      anna: 'sara.glb mpfb',
      max: 'avatarsdk.glb avatarsdk',
    })
  } finally {
    database.$client.close()
    rmSync(folder, { recursive: true, force: true })
  }
})

it('marks existing facts as shared only when asked and leaves other lines without one', () => {
  const folder = mkdtempSync(join(tmpdir(), 'vip-migrations-'))
  const database = openDatabase(':memory:')
  const { $client } = database

  try {
    migrateOnly(database, folder, (tag) => tag !== '0008_fact-transparency')
    $client.pragma('foreign_keys = OFF')
    $client.exec(`INSERT INTO persona_line (persona_id, kind, position, text) VALUES
      ('anna', 'fact', 0, 'You have pain in your chest.'),
      ('anna', 'differential', 0, 'Angina')`)
    $client.pragma('foreign_keys = ON')

    migrateDatabase(database)

    expect(
      $client.prepare('SELECT kind, transparency FROM persona_line ORDER BY kind').all(),
    ).toEqual([
      { kind: 'differential', transparency: null },
      { kind: 'fact', transparency: 0.5 },
    ])
  } finally {
    database.$client.close()
    rmSync(folder, { recursive: true, force: true })
  }
})
