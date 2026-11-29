import { VITAL_TEMPLATES } from '../config/cases'
import { type PatientCase, type PatientFact, PatientCaseSchema } from '../schemas/case'
import { INSTRUMENT_IDS } from '../schemas/instrument'
import { tidyCaseMedications } from './medication'

export function blankCase(): PatientCase {
  return {
    id: '',
    name: '',
    age: 40,
    sex: 'female',
    occupation: '',
    setting: '',
    difficulty: 'foundation',
    minutes: 6,
    avatar: { model: '', rig: 'mpfb', mood: 'neutral' },
    complaint: '',
    quote: '',
    triageNote: '',
    vitals: INSTRUMENT_IDS.map((instrument) => ({
      instrument,
      ...VITAL_TEMPLATES[instrument],
      value: '',
      indicated: false,
      rationale: '',
    })),
    greeting: '',
    manner: '',
    facts: [{ text: '', transparency: 0.5 }],
    concern: '',
    diagnosis: '',
    differentials: [],
    teachingPoint: '',
    medications: [],
    voice: '',
    vocabulary: [],
    checklist: [{ id: 'item', category: 'rapport', label: '' }],
  }
}

export function uniqueSlug(text: string, taken: readonly string[], fallback: string): string {
  const base =
    text
      .normalize('NFKD')
      .replace(/[̀-ͯ]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || fallback
  if (!taken.includes(base)) return base
  let suffix = 2
  while (taken.includes(`${base}-${suffix}`)) suffix += 1
  return `${base}-${suffix}`
}

export function caseIdFromName(name: string, taken: readonly string[]): string {
  return uniqueSlug(name, taken, 'patient')
}

function filled(lines: readonly string[]): string[] {
  return lines.map((line) => line.trim()).filter((line) => line.length > 0)
}

export function tidyCase(draft: PatientCase): PatientCase {
  const vocabulary = filled(draft.vocabulary ?? [])
  const tidy: PatientCase = {
    ...draft,
    name: draft.name.trim(),
    occupation: draft.occupation.trim(),
    setting: draft.setting.trim(),
    complaint: draft.complaint.trim(),
    quote: draft.quote.trim(),
    triageNote: draft.triageNote.trim(),
    greeting: draft.greeting.trim(),
    manner: draft.manner.trim(),
    concern: draft.concern.trim(),
    diagnosis: draft.diagnosis.trim(),
    teachingPoint: draft.teachingPoint.trim(),
    voice: draft.voice.trim(),
    avatar: { ...draft.avatar },
    vitals: draft.vitals.map((vital) => ({
      ...vital,
      value: vital.value.trim(),
      unit: vital.unit.trim(),
      rationale: vital.rationale.trim(),
    })),
    facts: draft.facts
      .map((fact): PatientFact => ({ text: fact.text.trim(), transparency: fact.transparency }))
      .filter((fact) => fact.text.length > 0),
    differentials: filled(draft.differentials),
    medications: tidyCaseMedications(draft.medications ?? []),
    checklist: draft.checklist
      .map((item) => ({ ...item, label: item.label.trim() }))
      .filter((item) => item.label.length > 0),
  }
  if (vocabulary.length > 0) tidy.vocabulary = vocabulary
  else delete tidy.vocabulary
  return tidy
}

export function caseIssues(draft: PatientCase): string[] {
  const result = PatientCaseSchema.safeParse(draft)
  if (result.success) return []
  return [...new Set(result.error.issues.map((issue) => issue.path.join('.')))]
}
