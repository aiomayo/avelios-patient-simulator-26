import type { HealthResponse } from '~shared/types'

export default defineEventHandler((): HealthResponse => {
  return { status: 'ok', time: new Date().toISOString() }
})
