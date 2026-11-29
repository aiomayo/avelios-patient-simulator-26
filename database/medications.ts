import { asc, count, inArray } from 'drizzle-orm'
import type { Medication } from '../engine/schemas/medication'
import type { PatientCase } from '../engine/schemas/case'
import type { Database } from './client'
import { writeMedications } from './personas'
import { medications, personaMedications, personas } from './schema'

type MedicationRow = typeof medications.$inferSelect

function toMedication(row: MedicationRow): Medication {
  const { imageFile, imageAuthor, imageLicense, imageSource } = row
  return {
    id: row.id,
    name: row.name,
    drugClass: row.drugClass,
    form: row.form,
    image:
      imageFile && imageAuthor && imageLicense && imageSource
        ? { file: imageFile, author: imageAuthor, license: imageLicense, source: imageSource }
        : null,
  }
}

export function listMedications(database: Database): Medication[] {
  return database
    .select()
    .from(medications)
    .orderBy(asc(medications.position))
    .all()
    .map(toMedication)
}

export function seedMedications(database: Database, catalogue: readonly Medication[]): number {
  return database.transaction((transaction) => {
    catalogue.forEach(({ id, name, drugClass, form, image }, position) => {
      const row = {
        position,
        name,
        drugClass,
        form,
        imageFile: image?.file ?? null,
        imageAuthor: image?.author ?? null,
        imageLicense: image?.license ?? null,
        imageSource: image?.source ?? null,
      }
      transaction
        .insert(medications)
        .values({ id, ...row })
        .onConflictDoUpdate({ target: medications.id, set: row })
        .run()
    })
    return catalogue.length
  })
}

export function seedPersonaMedications(
  database: Database,
  defaults: readonly PatientCase[],
): number {
  return database.transaction((transaction) => {
    const existing =
      transaction.select({ total: count() }).from(personaMedications).get()?.total ?? 0
    if (existing > 0) return 0
    const ids = defaults.map(({ id }) => id)
    if (ids.length === 0) return 0
    const present = new Set(
      transaction
        .select({ id: personas.id })
        .from(personas)
        .where(inArray(personas.id, ids))
        .all()
        .map(({ id }) => id),
    )
    let linked = 0
    for (const persona of defaults) {
      if (!present.has(persona.id) || persona.medications.length === 0) continue
      writeMedications(transaction, persona.id, persona.medications)
      linked += 1
    }
    return linked
  })
}
