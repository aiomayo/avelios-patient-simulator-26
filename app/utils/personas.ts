import type { PatientCase } from '~engine/schemas/case'

export type PersonaField = keyof PatientCase

export const PERSONA_ERRORS: Partial<Record<PersonaField, string>> = {
  avatar: 'Upload a 3D model of the patient',
  name: "Enter the patient's name",
  age: 'Enter an age in whole years',
  occupation: 'Enter an occupation',
  setting: 'Enter where the interview takes place',
  minutes: 'Enter a time limit in whole minutes',
  voice: 'Enter a voice id',
  complaint: 'Enter the presenting complaint',
  quote: 'Enter how the patient puts it',
  triageNote: 'Enter a triage note',
  chartHistory: 'Keep the known history to 1,000 characters',
  greeting: "Enter the patient's first words",
  manner: 'Describe how the patient speaks and behaves',
  facts: 'Add at least one fact',
  concern: 'Enter what worries the patient',
  vitals: 'Complete every vital sign',
  diagnosis: 'Enter the diagnosis',
  teachingPoint: 'Enter a teaching point',
  checklist: 'Add at least one checklist item',
}

const VITAL_ERRORS: Record<string, string> = {
  value: 'Enter a reading',
  rationale: 'Say why this reading matters, or does not',
}

export function hasIssue(issues: readonly string[], field: string): boolean {
  return issues.some((issue) => issue === field || issue.startsWith(`${field}.`))
}

export function fieldError(issues: readonly string[], path: string): string | undefined {
  if (!hasIssue(issues, path)) return undefined
  const [field, , part] = path.split('.')
  if (field === 'vitals' && part) return VITAL_ERRORS[part]
  return PERSONA_ERRORS[field as PersonaField]
}

export function capitalised(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1)
}

export function copyCase(source: PatientCase): PatientCase {
  return JSON.parse(JSON.stringify(source)) as PatientCase
}

export function sameCase(a: PatientCase, b: PatientCase): boolean {
  return JSON.stringify(a) === JSON.stringify(b)
}

export function requestFailure(error: unknown, fallback: string): string {
  const response = error as { data?: { message?: string }; statusMessage?: string }
  return response.data?.message || response.statusMessage || fallback
}
