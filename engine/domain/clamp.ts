import { UNIT_RANGE } from '../config/defaults'
import { RangeSchema, type Range } from '../schemas/range'

export function clamp(value: number, range: Range = UNIT_RANGE): number {
  const { min, max } = RangeSchema.parse(range)
  return Math.min(max, Math.max(min, value))
}
