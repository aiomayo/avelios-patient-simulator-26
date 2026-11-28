import { describe, expect, it } from 'vitest'
import { PATIENT_CASES } from '~engine/config/cases'
import { INSTRUMENTS } from '~engine/config/instruments'
import { reviewVitals, takeReading, vitalVerdict } from '~engine/domain/instruments'
import { INSTRUMENT_IDS } from '~engine/schemas/instrument'

const heartAttack = PATIENT_CASES.find((patientCase) => patientCase.id === 'gertrud-heart-attack')!

describe('instruments', () => {
  it('cover every instrument id exactly once', () => {
    expect(INSTRUMENTS.map((instrument) => instrument.id)).toEqual([...INSTRUMENT_IDS])
  })

  it('measure the vital each case labels the same way', () => {
    for (const patientCase of PATIENT_CASES) {
      for (const instrument of INSTRUMENTS) {
        expect(takeReading(patientCase, instrument.id)?.label).toBe(instrument.measures)
      }
    }
  })
})

describe('takeReading', () => {
  it('returns only the vital the instrument measures', () => {
    expect(takeReading(heartAttack, 'bp')).toEqual({
      instrument: 'bp',
      label: 'BP',
      value: '162/96',
      unit: 'mmHg',
    })
  })

  it('does not include the indication or rationale', () => {
    const keys = Object.keys(takeReading(heartAttack, 'pulse') ?? {})
    expect(keys).not.toContain('indicated')
    expect(keys).not.toContain('rationale')
  })

  it('returns undefined when the case has no such vital', () => {
    expect(takeReading({ ...heartAttack, vitals: [] }, 'temp')).toBeUndefined()
  })
})

describe('vitalVerdict', () => {
  it('covers the four combinations', () => {
    expect(vitalVerdict(true, true)).toBe('well-chosen')
    expect(vitalVerdict(false, true)).toBe('not-needed')
    expect(vitalVerdict(true, false)).toBe('missed')
    expect(vitalVerdict(false, false)).toBe('rightly-skipped')
  })
})

describe('reviewVitals', () => {
  it('returns one review per instrument in kit order', () => {
    expect(reviewVitals(heartAttack, []).map((review) => review.instrument)).toEqual([
      ...INSTRUMENT_IDS,
    ])
  })

  it('judges each vital against what was measured', () => {
    const verdicts = Object.fromEntries(
      reviewVitals(heartAttack, ['pulse', 'temp']).map((review) => [
        review.instrument,
        review.verdict,
      ]),
    )
    expect(verdicts).toEqual({
      pulse: 'well-chosen',
      bp: 'missed',
      spo2: 'missed',
      temp: 'not-needed',
    })
  })

  it('reveals readings only for measured vitals', () => {
    const reviews = reviewVitals(heartAttack, ['bp'])
    expect(reviews.find((review) => review.instrument === 'bp')?.reading?.value).toBe('162/96')
    for (const review of reviews.filter((entry) => entry.instrument !== 'bp')) {
      expect(review.reading).toBeUndefined()
    }
  })

  it('ignores duplicate measurements', () => {
    expect(reviewVitals(heartAttack, ['bp', 'bp'])).toEqual(reviewVitals(heartAttack, ['bp']))
  })
})
