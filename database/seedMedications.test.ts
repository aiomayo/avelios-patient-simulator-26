import { access } from 'node:fs/promises'
import { describe, expect, it } from 'vitest'
import { PATIENT_CASES } from '../engine/config/cases'
import { MEDICATION_IDS, MEDICATIONS } from '../engine/config/medications'
import { MedicationSchema } from '../engine/schemas/medication'

const PHOTOS = new URL('../public/medications/', import.meta.url)

describe('medication catalogue', () => {
  it('has unique ids and valid entries', () => {
    expect(new Set(MEDICATION_IDS).size).toBe(MEDICATION_IDS.length)
    for (const medication of MEDICATIONS)
      expect(MedicationSchema.parse(medication)).toEqual(medication)
  })

  it('links every seed persona only to catalogue medicines, once each', () => {
    for (const { medications } of PATIENT_CASES) {
      const ids = medications.map(({ id }) => id)
      expect(new Set(ids).size).toBe(ids.length)
      for (const id of ids) expect(MEDICATION_IDS).toContain(id)
    }
  })

  const photographed = MEDICATIONS.flatMap(({ id, image }) => (image ? [{ id, ...image }] : []))

  it.each(photographed)(
    'ships the credited photo for $id',
    async ({ file, author, license, source }) => {
      await expect(access(new URL(file, PHOTOS))).resolves.toBeUndefined()
      expect(author.trim()).not.toBe('')
      expect(license).toMatch(/^(CC0|CC BY|Public domain)/i)
      expect(source).toMatch(/^https:\/\/commons\.wikimedia\.org\/wiki\/File:/)
    },
  )
})
