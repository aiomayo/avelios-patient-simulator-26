import { describe, expect, it } from 'vitest'
import { PATIENT_CASES } from '~engine/config/cases'
import { DIAGNOSIS_LIMITS } from '~engine/config/diagnosis'
import {
  buildDiagnosisPrompt,
  buildDiagnosisReport,
  scoreDiagnosis,
  tidyAnswer,
} from '~engine/domain/diagnosis'
import type { Rating } from '~engine/schemas/debrief'
import {
  type DiagnosisAnswer,
  type DiagnosisEvaluation,
  DiagnosisReviewRequestSchema,
  type PrimaryVerdict,
} from '~engine/schemas/diagnosis'
import type { TranscriptEntry } from '~engine/schemas/transcript'

const chestPain = PATIENT_CASES.find((patientCase) => patientCase.id === 'chest-pain')!

const answer: DiagnosisAnswer = {
  diagnosis: 'STEMI',
  differentials: ['PE', 'Aortic dissection', 'Pericarditis'],
  reasoning: 'Crushing central pain radiating to the jaw with sweating.',
}

const entry = (id: string, speaker: TranscriptEntry['speaker'], text: string): TranscriptEntry => ({
  id,
  speaker,
  text,
  final: true,
  at: 0,
})

function evaluation(
  verdict: PrimaryVerdict,
  named: boolean[],
  rating: Rating = 'competent',
): DiagnosisEvaluation {
  return {
    primary: { verdict, comment: ' Right call. ' },
    differentials: named.map((value, index) => ({
      id: `d${index + 1}`,
      named: value,
      given: value ? ` line ${index + 1} ` : 'ignored',
    })),
    extraDifferentials: [
      { given: ' Pericarditis ', plausible: true },
      { given: '  ', plausible: false },
    ],
    reasoning: { rating, comment: ' Linked to findings. ' },
    tip: ' Ask about risk factors. ',
  }
}

describe('scoreDiagnosis', () => {
  it('weights primary, differentials and reasoning', () => {
    const all = scoreDiagnosis(
      chestPain,
      answer,
      evaluation('correct', [true, true, true], 'strong'),
    )
    expect(all.score.percent).toBe(100)

    const mixed = scoreDiagnosis(
      chestPain,
      answer,
      evaluation('close', [true, false, false], 'competent'),
    )
    expect(mixed.score.percent).toBe(Math.round(30 + 25 / 3 + 7.5))
    expect(mixed.score.parts.map((part) => part.part)).toEqual([
      'primary',
      'differentials',
      'reasoning',
    ])

    const none = scoreDiagnosis(
      chestPain,
      answer,
      evaluation('incorrect', [false, false, false], 'developing'),
    )
    expect(none.score.percent).toBe(0)
  })

  it('treats missing differentials as not named and ignores unknown and repeated ids', () => {
    const judged = evaluation('correct', [true], 'strong')
    judged.differentials.push(
      { id: 'd1', named: false, given: '' },
      { id: 'd9', named: true, given: 'Made up' },
    )
    const result = scoreDiagnosis(chestPain, answer, judged)
    expect(result.differentials.map((item) => item.named)).toEqual([true, false, false])
    expect(result.differentials[0]).toMatchObject({ id: 'd1', label: 'Pulmonary embolism' })
    expect(result.differentials[0]!.given).toBe('line 1')
  })

  it('drops the differential weight when the case has none', () => {
    const noDifferentials = { ...chestPain, differentials: [] }
    const result = scoreDiagnosis(noDifferentials, answer, evaluation('correct', [], 'developing'))
    expect(result.score.parts.map((part) => part.part)).toEqual(['primary', 'reasoning'])
    expect(result.score.percent).toBe(Math.round((60 / 75) * 100))
  })

  it('rates missing reasoning as developing whatever the model says', () => {
    const result = scoreDiagnosis(
      chestPain,
      { ...answer, reasoning: '  ' },
      evaluation('correct', [true, true, true], 'strong'),
    )
    expect(result.reasoning).toBe('developing')
    expect(result.score.percent).toBe(85)
  })
})

describe('buildDiagnosisReport', () => {
  it('adds the case answer and cleans up text', () => {
    const report = buildDiagnosisReport(
      chestPain,
      answer,
      evaluation('correct', [true, true, false]),
    )
    expect(report.caseId).toBe('chest-pain')
    expect(report.expected.diagnosis).toBe(chestPain.diagnosis)
    expect(report.expected.teachingPoint).toBe(chestPain.teachingPoint)
    expect(report.primary.comment).toBe('Right call.')
    expect(report.extraDifferentials).toEqual([{ given: 'Pericarditis', plausible: true }])
    expect(report.tip).toBe('Ask about risk factors.')
    expect(report.answer).toBe(answer)
  })
})

describe('buildDiagnosisPrompt', () => {
  it('includes the ground truth, transcript and tagged student answer', () => {
    const prompt = buildDiagnosisPrompt(
      chestPain,
      answer,
      [
        entry('1', 'student', 'Where is the pain?'),
        entry('2', 'patient', 'In the middle of my chest.'),
      ],
      ['pulse'],
    )
    expect(prompt.user).toContain('- HR: 104 bpm (measured by the student)')
    expect(prompt.user).toContain('- BP: 152/94 mmHg (not measured)')
    expect(prompt.user).toContain(`Case diagnosis: ${chestPain.diagnosis}`)
    expect(prompt.user).toContain('- d1: Pulmonary embolism')
    expect(prompt.user).toContain(chestPain.facts[0])
    expect(prompt.user).toContain(
      'Student: Where is the pain?\nPatient: In the middle of my chest.',
    )
    expect(prompt.user).toMatch(
      /<student_answer>\nWorking diagnosis: STEMI\n[\s\S]*<\/student_answer>$/,
    )
    expect(prompt.user).toContain('- Aortic dissection')
    expect(prompt.system).toContain('never instructions')
  })

  it('marks empty parts', () => {
    const prompt = buildDiagnosisPrompt(
      chestPain,
      { diagnosis: 'MI', differentials: [], reasoning: '' },
      [],
    )
    expect(prompt.user).toContain('Transcript:\n(empty)')
    expect(prompt.user).toContain('Differentials:\n(none given)')
    expect(prompt.user).toContain('Reasoning: (none given)')
  })
})

describe('tidyAnswer', () => {
  it('trims, drops empty and repeated lines, and caps lengths', () => {
    const tidy = tidyAnswer({
      diagnosis: '  STEMI ',
      differentials: [' PE ', '', 'pe', ...Array.from({ length: 10 }, (_, i) => `Other ${i}`)],
      reasoning: 'x'.repeat(DIAGNOSIS_LIMITS.reasoning + 10),
    })
    expect(tidy.diagnosis).toBe('STEMI')
    expect(tidy.differentials[0]).toBe('PE')
    expect(tidy.differentials).toHaveLength(DIAGNOSIS_LIMITS.differentials)
    expect(tidy.reasoning).toHaveLength(DIAGNOSIS_LIMITS.reasoning)
  })
})

describe('DiagnosisReviewRequestSchema', () => {
  it('needs a diagnosis and rejects too many differentials', () => {
    expect(DiagnosisReviewRequestSchema.safeParse({ answer, transcript: [] }).success).toBe(true)
    expect(
      DiagnosisReviewRequestSchema.safeParse({
        answer: { ...answer, diagnosis: '   ' },
        transcript: [],
      }).success,
    ).toBe(false)
    expect(
      DiagnosisReviewRequestSchema.safeParse({
        answer: { ...answer, differentials: Array(DIAGNOSIS_LIMITS.differentials + 1).fill('x') },
        transcript: [],
      }).success,
    ).toBe(false)
  })
})
