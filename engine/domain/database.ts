import { DEFAULT_DATABASE_PATH } from '../config/database'

type Env = Record<string, string | undefined>

export function resolveDatabasePath(env: Env): string {
  return env.DATABASE_URL?.trim() || DEFAULT_DATABASE_PATH
}
