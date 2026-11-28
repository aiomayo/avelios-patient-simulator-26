import { existsSync } from 'node:fs'
import { defineConfig } from 'drizzle-kit'
import { resolveDatabasePath } from './engine/domain/database'

if (existsSync('.env')) process.loadEnvFile('.env')

export default defineConfig({
  dialect: 'sqlite',
  schema: './database/schema.ts',
  out: './drizzle',
  dbCredentials: { url: resolveDatabasePath(process.env) },
})
