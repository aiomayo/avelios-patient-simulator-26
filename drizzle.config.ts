import { existsSync } from 'node:fs'
import { isAbsolute, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { defineConfig } from 'drizzle-kit'

if (existsSync('.env')) process.loadEnvFile('.env')

const configuredPath = process.env.DATABASE_URL?.trim() || '.data/vip.sqlite'
const databaseUrl = configuredPath.startsWith('file:')
  ? fileURLToPath(configuredPath)
  : configuredPath === ':memory:' || isAbsolute(configuredPath)
    ? configuredPath
    : resolve(process.cwd(), configuredPath)

export default defineConfig({
  dialect: 'sqlite',
  schema: './server/database/schema.ts',
  out: './drizzle',
  dbCredentials: { url: databaseUrl },
})
