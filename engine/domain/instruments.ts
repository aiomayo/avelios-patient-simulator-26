import { INSTRUMENTS } from '../config/instruments'
import type { PatientCase } from '../schemas/case'
import type { InstrumentId, Reading, VitalReview, VitalVerdict } from '../schemas/instrument'

export function takeReading(
  patientCase: PatientCase,
  instrument: InstrumentId,
): Reading | undefined {
  const vital = patientCase.vitals.find((entry) => entry.instrument === instrument)
  if (!vital) return undefined
  return { instrument, label: vital.label, value: vital.value, unit: vital.unit }
}

export function vitalVerdict(indicated: boolean, measured: boolean): VitalVerdict {
  if (measured) return indicated ? 'well-chosen' : 'not-needed'
  return indicated ? 'missed' : 'rightly-skipped'
}

export function reviewVitals(patientCase: PatientCase, measured: InstrumentId[]): VitalReview[] {
  const taken = new Set(measured)
  const reviews: VitalReview[] = []
  for (const instrument of INSTRUMENTS) {
    const vital = patientCase.vitals.find((entry) => entry.instrument === instrument.id)
    if (!vital) continue
    const wasMeasured = taken.has(instrument.id)
    reviews.push({
      instrument: instrument.id,
      label: vital.label,
      verdict: vitalVerdict(vital.indicated, wasMeasured),
      rationale: vital.rationale,
      reading: wasMeasured ? takeReading(patientCase, instrument.id) : undefined,
    })
  }
  return reviews
}
