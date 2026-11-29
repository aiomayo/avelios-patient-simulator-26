import { describe, expect, it } from 'vitest'
import { MEDICATION_LIMITS, MEDICATIONS, NEUTRAL_RATIONALE } from '~engine/config/medications'
import {
  isMedicationId,
  medicationImageUrl,
  scoreTreatment,
  tidyCaseMedications,
  tidyMedicationPicks,
} from '~engine/domain/medication'
import type { CaseMedication } from '~engine/schemas/medication'

const heartAttack: CaseMedication[] = [
  { id: 'aspirin', role: 'indicated', rationale: 'Antiplatelet.' },
  { id: 'heparin', role: 'indicated', rationale: 'Anticoagulant.' },
  { id: 'ibuprofen', role: 'avoid', rationale: 'Raises cardiac risk.' },
]

describe('isMedicationId', () => {
  it('knows the catalogue ids only', () => {
    expect(isMedicationId('aspirin')).toBe(true)
    expect(isMedicationId('unobtainium')).toBe(false)
  })
})

describe('medicationImageUrl', () => {
  it('points into the public medication folder', () => {
    expect(
      medicationImageUrl({ file: 'aspirin.jpg', author: 'A', license: 'CC0', source: 'x' }),
    ).toBe('/medications/aspirin.jpg')
    expect(medicationImageUrl(null)).toBeNull()
  })
})

describe('tidyMedicationPicks', () => {
  it('trims, drops unknown and repeated ids, and caps the list', () => {
    expect(tidyMedicationPicks([' aspirin ', 'aspirin', 'unknown', 'heparin'])).toEqual([
      'aspirin',
      'heparin',
    ])
    const many = MEDICATIONS.map(({ id }) => id)
    expect(tidyMedicationPicks(many)).toHaveLength(MEDICATION_LIMITS.picks)
  })
})

describe('tidyCaseMedications', () => {
  it('keeps the first entry per medicine and trims rationales', () => {
    expect(
      tidyCaseMedications([
        { id: 'aspirin', role: 'indicated', rationale: '  Helps.  ' },
        { id: 'aspirin', role: 'avoid', rationale: 'Duplicate.' },
      ]),
    ).toEqual([{ id: 'aspirin', role: 'indicated', rationale: 'Helps.' }])
  })
})

describe('scoreTreatment', () => {
  it('gives full credit for every indicated medicine', () => {
    expect(scoreTreatment(heartAttack, ['aspirin', 'heparin']).fraction).toBe(1)
  })

  it('gives part credit for a missed medicine', () => {
    expect(scoreTreatment(heartAttack, ['aspirin']).fraction).toBe(0.5)
  })

  it('takes credit away for a medicine to avoid and never goes below zero', () => {
    expect(scoreTreatment(heartAttack, ['aspirin', 'heparin', 'ibuprofen']).fraction).toBe(0.5)
    expect(scoreTreatment(heartAttack, ['ibuprofen']).fraction).toBe(0)
  })

  it('ignores neutral picks in the score but lists them', () => {
    const { fraction, results } = scoreTreatment(heartAttack, ['aspirin', 'heparin', 'omeprazole'])
    expect(fraction).toBe(1)
    expect(results.at(-1)).toMatchObject({
      id: 'omeprazole',
      name: 'Omeprazole',
      role: 'neutral',
      picked: true,
      rationale: NEUTRAL_RATIONALE,
    })
  })

  it('lists the case medicines in order with what the student picked', () => {
    const { results } = scoreTreatment(heartAttack, ['heparin'])
    expect(results.map(({ id, role, picked }) => [id, role, picked])).toEqual([
      ['aspirin', 'indicated', false],
      ['heparin', 'indicated', true],
      ['ibuprofen', 'avoid', false],
    ])
    expect(results[0]?.image).toBe('/medications/aspirin.jpg')
  })

  it('scores a case with only medicines to avoid as all or nothing', () => {
    const avoidOnly: CaseMedication[] = [{ id: 'prednisolone', role: 'avoid', rationale: 'No.' }]
    expect(scoreTreatment(avoidOnly, []).fraction).toBe(1)
    expect(scoreTreatment(avoidOnly, ['prednisolone']).fraction).toBe(0)
  })

  it('leaves the part out when the case lists no medicines', () => {
    expect(scoreTreatment([], ['aspirin']).fraction).toBeNull()
  })
})
