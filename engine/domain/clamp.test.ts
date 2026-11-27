import { describe, expect, it } from 'vitest'
import { clamp } from '~engine/domain/clamp'

describe('clamp', () => {
  it('clamps values into the unit range by default', () => {
    expect(clamp(-1)).toBe(0)
    expect(clamp(0.5)).toBe(0.5)
    expect(clamp(2)).toBe(1)
  })
})
