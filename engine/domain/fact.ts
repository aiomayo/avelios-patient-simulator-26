import { FACT_TRANSPARENCY } from '../config/cases'
import { UNIT_RANGE } from '../config/defaults'
import type { PatientFact } from '../schemas/case'
import { clamp } from './clamp'

export type FactDisclosure = 'volunteered' | 'asked' | 'avoided'

export function blankFact(): PatientFact {
  return { text: '', transparency: FACT_TRANSPARENCY.blank }
}

export function factDisclosure(transparency: number): FactDisclosure {
  if (transparency >= UNIT_RANGE.max) return 'volunteered'
  if (transparency <= UNIT_RANGE.min) return 'avoided'
  return 'asked'
}

export function tidyFacts(facts: readonly PatientFact[]): PatientFact[] {
  return facts.flatMap((fact) => {
    const text = fact.text.trim()
    return text ? [{ text, transparency: clamp(fact.transparency) }] : []
  })
}
