import { mkdir } from 'node:fs/promises'
import { dirname, isAbsolute, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { DataSource } from 'typeorm'
import { PatientFactEntity } from './entities/patient-fact'
import { PatientEntity } from './entities/patient'
import { CreatePatients2026112800000 } from './migrations/2026112800000-create-patients'

const DEFAULT_DATABASE_PATH = resolve(process.cwd(), '.data/vip.sqlite')

export function resolveDatabasePath(value = process.env.DATABASE_URL): string {
  const configuredPath = value?.trim()
  if (!configuredPath) return DEFAULT_DATABASE_PATH
  if (configuredPath === ':memory:') return configuredPath
  if (configuredPath.startsWith('file:')) return fileURLToPath(configuredPath)
  return isAbsolute(configuredPath) ? configuredPath : resolve(process.cwd(), configuredPath)
}

export function createAppDataSource(database = resolveDatabasePath()): DataSource {
  return new DataSource({
    type: 'better-sqlite3',
    database,
    entities: [PatientEntity, PatientFactEntity],
    migrations: [CreatePatients2026112800000],
    migrationsRun: true,
    synchronize: false,
    enableWAL: database !== ':memory:',
    prepareDatabase: (sqlite) => sqlite.pragma('foreign_keys = ON'),
  })
}

let dataSourcePromise: Promise<DataSource> | undefined

export function getDataSource(): Promise<DataSource> {
  if (!dataSourcePromise) {
    dataSourcePromise = (async () => {
      const database = resolveDatabasePath()
      if (database !== ':memory:') await mkdir(dirname(database), { recursive: true })
      return createAppDataSource(database).initialize()
    })().catch((error: unknown) => {
      dataSourcePromise = undefined
      throw error
    })
  }
  return dataSourcePromise
}
