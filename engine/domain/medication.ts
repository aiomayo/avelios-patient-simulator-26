import {
  MEDICATION_IDS,
  MEDICATION_IMAGE_PATH,
  MEDICATION_LIMITS,
  MEDICATIONS,
  NEUTRAL_RATIONALE,
} from '../config/medications'
import type {
  CaseMedication,
  Medication,
  MedicationId,
  MedicationImage,
  TreatmentResult,
} from '../schemas/medication'
import { clamp } from './clamp'

export interface TreatmentScore {
  fraction: number | null
  results: TreatmentResult[]
}

const KNOWN: ReadonlySet<string> = new Set(MEDICATION_IDS)

export function isMedicationId(id: string): id is MedicationId {
  return KNOWN.has(id)
}

export function medicationImageUrl(image: MedicationImage | null): string | null {
  return image ? `${MEDICATION_IMAGE_PATH}${image.file}` : null
}

export function tidyMedicationPicks(ids: readonly string[]): MedicationId[] {
  const picks: MedicationId[] = []
  for (const raw of ids) {
    const id = raw.trim()
    if (isMedicationId(id) && !picks.includes(id)) picks.push(id)
  }
  return picks.slice(0, MEDICATION_LIMITS.picks)
}

export function tidyCaseMedications(entries: readonly CaseMedication[]): CaseMedication[] {
  const seen = new Set<string>()
  const tidy: CaseMedication[] = []
  for (const entry of entries) {
    if (seen.has(entry.id)) continue
    seen.add(entry.id)
    tidy.push({ ...entry, rationale: entry.rationale.trim() })
  }
  return tidy.slice(0, MEDICATION_LIMITS.perCase)
}

export function scoreTreatment(
  caseMedications: readonly CaseMedication[],
  picked: readonly string[],
  catalogue: readonly Medication[] = MEDICATIONS,
): TreatmentScore {
  const chosen = new Set(picked)
  const byId = new Map(catalogue.map((medication) => [medication.id, medication]))
  const describe = (id: string) => {
    const medication = byId.get(id)
    return {
      id,
      name: medication?.name ?? id,
      form: medication?.form ?? 'tablet',
      image: medicationImageUrl(medication?.image ?? null),
    }
  }

  const listed = new Set<string>(caseMedications.map(({ id }) => id))
  const results: TreatmentResult[] = [
    ...caseMedications.map(({ id, role, rationale }) => ({
      ...describe(id),
      role,
      picked: chosen.has(id),
      rationale,
    })),
    ...[...chosen]
      .filter((id) => !listed.has(id))
      .map((id) => ({
        ...describe(id),
        role: 'neutral' as const,
        picked: true,
        rationale: NEUTRAL_RATIONALE,
      })),
  ]

  if (caseMedications.length === 0) return { fraction: null, results }

  const indicated = caseMedications.filter(({ role }) => role === 'indicated')
  const hits = indicated.filter(({ id }) => chosen.has(id)).length
  const harms = caseMedications.filter(({ role, id }) => role === 'avoid' && chosen.has(id)).length
  const fraction =
    indicated.length > 0 ? clamp((hits - harms) / indicated.length) : harms > 0 ? 0 : 1

  return { fraction, results }
}
