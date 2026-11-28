import { COMMON_VOCABULARY, MAX_VOCABULARY_TERMS } from '../config/voice'
import type { PatientCase } from '../schemas/case'

type VocabularySource = Pick<PatientCase, 'name' | 'vocabulary'>

export function buildSttVocabulary(patientCase?: VocabularySource): string[] {
  const candidates = [
    ...(patientCase?.vocabulary ?? []),
    ...(patientCase?.name.split(/\s+/) ?? []),
    ...COMMON_VOCABULARY,
  ]
  const seen = new Set<string>()
  const terms: string[] = []
  for (const candidate of candidates) {
    const term = candidate.trim()
    const key = term.toLowerCase()
    if (!term || seen.has(key)) continue
    seen.add(key)
    terms.push(term)
  }
  return terms.slice(0, MAX_VOCABULARY_TERMS)
}

export function buildSttPrompt(terms: readonly string[]): string | undefined {
  if (terms.length === 0) return undefined
  return `${terms.join(', ')}.`
}
