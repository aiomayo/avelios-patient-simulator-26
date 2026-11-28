import { describe, expect, it } from 'vitest'
import { PATIENT_CASES } from '~engine/config/cases'
import { BODY_TOOL_NAME } from '~engine/config/avatar'
import { initialBody } from '~engine/domain/avatar'
import { buildPatientInstructions } from '~engine/domain/patientPrompt'

describe('buildPatientInstructions', () => {
  it('includes identity, every fact and the concern', () => {
    for (const patientCase of PATIENT_CASES) {
      const prompt = buildPatientInstructions(patientCase)
      expect(prompt).toContain(patientCase.name)
      expect(prompt).toContain(String(patientCase.age))
      expect(prompt).toContain(patientCase.concern)
      for (const fact of patientCase.facts) expect(prompt).toContain(fact)
    }
  })

  it('asks for sound markers only when the voice is expressive', () => {
    const [patientCase] = PATIENT_CASES
    if (!patientCase) throw new Error('no cases')
    expect(buildPatientInstructions(patientCase)).not.toContain('sound markers')
    expect(buildPatientInstructions(patientCase, { expressive: true })).toContain('sound markers')
  })

  it('explains body control only when the avatar can be moved', () => {
    const [patientCase] = PATIENT_CASES
    if (!patientCase) throw new Error('no cases')
    expect(buildPatientInstructions(patientCase)).not.toContain(BODY_TOOL_NAME)
    const prompt = buildPatientInstructions(patientCase, { body: initialBody('sad') })
    expect(prompt).toContain(BODY_TOOL_NAME)
    expect(prompt).toContain('eyes open')
    expect(prompt).toContain('Never only say that you are doing it')
    expect(prompt).toContain('Everything you write is read aloud')
  })

  it('never contains the diagnosis or the checklist', () => {
    for (const patientCase of PATIENT_CASES) {
      const prompt = buildPatientInstructions(patientCase)
      expect(prompt).not.toContain(patientCase.diagnosis)
      for (const differential of patientCase.differentials) {
        expect(prompt).not.toContain(differential)
      }
    }
  })
})
