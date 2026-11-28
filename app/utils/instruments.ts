import type { InstrumentId, VitalVerdict } from '~engine/schemas/instrument'

export const INSTRUMENT_ICONS: Record<InstrumentId, string> = {
  pulse: 'i-lucide-heart-pulse',
  bp: 'i-lucide-gauge',
  spo2: 'i-lucide-droplet',
  temp: 'i-lucide-thermometer',
}

export const VERDICT_LOOKS: Record<VitalVerdict, { icon: string; tone: string }> = {
  'well-chosen': { icon: 'i-lucide-circle-check', tone: 'text-patient' },
  'not-needed': { icon: 'i-lucide-circle-minus', tone: 'text-student' },
  missed: { icon: 'i-lucide-circle-x', tone: 'text-student' },
  'rightly-skipped': { icon: 'i-lucide-circle-dashed', tone: 'text-muted' },
}
