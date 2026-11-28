import { describe, expect, it } from 'vitest'
import { DEFAULT_DATABASE_PATH } from '~engine/config/database'
import { resolveDatabasePath } from '~engine/domain/database'

describe('resolveDatabasePath', () => {
  it('uses DATABASE_URL when it is set', () => {
    expect(resolveDatabasePath({ DATABASE_URL: ' /var/lib/vip.sqlite ' })).toBe(
      '/var/lib/vip.sqlite',
    )
  })

  it('falls back to the default when DATABASE_URL is missing or blank', () => {
    expect(resolveDatabasePath({})).toBe(DEFAULT_DATABASE_PATH)
    expect(resolveDatabasePath({ DATABASE_URL: '  ' })).toBe(DEFAULT_DATABASE_PATH)
  })
})
