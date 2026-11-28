import type { InstrumentId, VitalVerdict } from '../schemas/instrument'

export interface Instrument {
  id: InstrumentId
  name: string
  measures: string
  measureMs: number
}

export const INSTRUMENTS: Instrument[] = [
  { id: 'pulse', name: 'Pulse check', measures: 'HR', measureMs: 2000 },
  { id: 'bp', name: 'Blood pressure cuff', measures: 'BP', measureMs: 1000 },
  { id: 'spo2', name: 'Pulse oximeter', measures: 'SpO₂', measureMs: 2000 },
  { id: 'temp', name: 'Thermometer', measures: 'Temp', measureMs: 1000 },
]

export const VITAL_VERDICT_LABELS: Record<VitalVerdict, string> = {
  'well-chosen': 'Well chosen',
  'not-needed': 'Not needed',
  missed: 'Missed',
  'rightly-skipped': 'Rightly skipped',
}
