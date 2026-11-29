import type { MedicationForm, TreatmentResult } from '~engine/schemas/medication'

export const MEDICATION_FORM_ICONS: Record<MedicationForm, string> = {
  tablet: 'i-lucide-pill',
  capsule: 'i-lucide-pill',
  injection: 'i-lucide-syringe',
  infusion: 'i-lucide-droplets',
  inhaler: 'i-lucide-wind',
  spray: 'i-lucide-spray-can',
  powder: 'i-lucide-package-open',
}

export function treatmentLook(result: TreatmentResult): { icon: string; tone: string } {
  if (result.role === 'indicated')
    return result.picked
      ? { icon: 'i-lucide-circle-check', tone: 'text-patient' }
      : { icon: 'i-lucide-circle-dashed', tone: 'text-dimmed' }
  if (result.role === 'avoid')
    return result.picked
      ? { icon: 'i-lucide-triangle-alert', tone: 'text-student' }
      : { icon: 'i-lucide-shield-check', tone: 'text-muted' }
  return { icon: 'i-lucide-circle-minus', tone: 'text-muted' }
}
