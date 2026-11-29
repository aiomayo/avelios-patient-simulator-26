import { describe, expect, it } from 'vitest'
import { PATIENT_CASES } from '~engine/config/cases'
import { BODY_TOOL_NAME } from '~engine/config/avatar'
import { CAMERA_TOOL_NAME } from '~engine/config/camera'
import { initialBody } from '~engine/domain/avatar'
import { buildPatientInstructions } from '~engine/domain/patientPrompt'

describe('buildPatientInstructions', () => {
  it('includes identity, every fact and the concern', () => {
    for (const patientCase of PATIENT_CASES) {
      const prompt = buildPatientInstructions(patientCase)
      expect(prompt).toContain(patientCase.name)
      expect(prompt).toContain(String(patientCase.age))
      expect(prompt).toContain(patientCase.concern)
      for (const fact of patientCase.facts) expect(prompt).toContain(fact.text)
    }
  })

  it('explains proactive disclosure and low-transparency facts', () => {
    const patientCase = {
      ...PATIENT_CASES[0]!,
      facts: [
        { text: 'You mention this freely', transparency: 1 },
        { text: 'You share this only if asked', transparency: 0.5 },
        { text: 'You avoid this topic', transparency: 0 },
      ],
    }
    const prompt = buildPatientInstructions(patientCase)
    expect(prompt).toContain('never shared proactively')
    expect(prompt).toContain('Transparency: 0.50')
    expect(prompt).toContain('Avoid the subject')
  })

  it('lists the sounds the voice can make', () => {
    const [patientCase] = PATIENT_CASES
    if (!patientCase) throw new Error('no cases')
    const prompt = buildPatientInstructions(patientCase)
    expect(prompt).toContain('[cough]')
    expect(prompt).toContain('[clear throat]')
  })

  it('forbids brackets when the voice cannot make sounds', () => {
    const [patientCase] = PATIENT_CASES
    if (!patientCase) throw new Error('no cases')
    const prompt = buildPatientInstructions(patientCase, { soundTags: false })
    expect(prompt).not.toContain('[cough]')
    expect(prompt).toContain('never use asterisks, brackets or parentheses')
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

  it('explains the webcam only when the camera tool exists', () => {
    const [patientCase] = PATIENT_CASES
    if (!patientCase) throw new Error('no cases')
    expect(buildPatientInstructions(patientCase)).not.toContain(CAMERA_TOOL_NAME)
    expect(buildPatientInstructions(patientCase, { camera: true })).toContain(CAMERA_TOOL_NAME)
  })

  it('names the diagnosis only in the rule not to tell it, and never the differentials', () => {
    for (const patientCase of PATIENT_CASES) {
      const prompt = buildPatientInstructions(patientCase)
      expect(prompt.split(patientCase.diagnosis)).toHaveLength(2)
      expect(prompt).toContain(`You suffer from ${patientCase.diagnosis} but never tell this`)
      for (const differential of patientCase.differentials) {
        expect(prompt).not.toContain(differential)
      }
    }
  })
})
