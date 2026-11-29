import { describe, expect, it } from 'vitest'
import { PATIENT_CASES } from '~engine/config/cases'
import {
  DIAGNOSIS_FEEDBACK_LIMITS,
  DIAGNOSIS_LIMITS,
  DIAGNOSIS_REPORT_VERSION,
} from '~engine/config/diagnosis'
import {
  buildDiagnosisPrompt,
  buildDiagnosisReport,
  diagnosisScoreTone,
  isCurrentDiagnosisReport,
  scoreDiagnosis,
  tidyAnswer,
} from '~engine/domain/diagnosis'
import type { Rating } from '~engine/schemas/debrief'
import {
  type DiagnosisAnswer,
  type DiagnosisEvaluation,
  DiagnosisReportSchema,
  DiagnosisReviewRequestSchema,
  type PrimaryVerdict,
} from '~engine/schemas/diagnosis'
import type { TranscriptEntry } from '~engine/schemas/transcript'

const heartAttack = PATIENT_CASES.find((patientCase) => patientCase.id === 'gertrud-heart-attack')!

const answer: DiagnosisAnswer = {
  diagnosis: 'STEMI',
  differentials: ['PE', 'Aortic dissection', 'Pericarditis'],
  medications: ['aspirin', 'glyceryl-trinitrate', 'clopidogrel', 'heparin'],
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
      clue: ` clue ${index + 1} `,
    })),
    extraDifferentials: [
      { given: ' Pericarditis ', plausible: true },
      { given: '  ', plausible: false },
    ],
    reasoning: { rating, comment: ' Linked to findings. ' },
    nextSteps: [' Ask about risk factors. ', ' ', 'Two', 'Three', 'Four'],
  }
}

describe('scoreDiagnosis', () => {
  it('weights primary, differentials, treatment and reasoning', () => {
    const all = scoreDiagnosis(
      heartAttack,
      answer,
      evaluation('correct', [true, true, true], 'strong'),
    )
    expect(all.score.percent).toBe(100)

    const mixed = scoreDiagnosis(
      heartAttack,
      answer,
      evaluation('close', [true, false, false], 'competent'),
    )
    expect(mixed.score.percent).toBe(Math.round(25 + 20 / 3 + 15 + 7.5))
    expect(mixed.score.parts.map((part) => part.part)).toEqual([
      'primary',
      'differentials',
      'treatment',
      'reasoning',
    ])

    const none = scoreDiagnosis(
      heartAttack,
      { ...answer, medications: ['ibuprofen'] },
      evaluation('incorrect', [false, false, false], 'developing'),
    )
    expect(none.score.percent).toBe(0)
  })

  it('treats missing differentials as not named and ignores unknown and repeated ids', () => {
    const judged = evaluation('correct', [true], 'strong')
    judged.differentials.push(
      { id: 'd1', named: false, given: '', clue: '' },
      { id: 'd9', named: true, given: 'Made up', clue: '' },
    )
    const result = scoreDiagnosis(heartAttack, answer, judged)
    expect(result.differentials.map((item) => item.named)).toEqual([true, false, false])
    expect(result.differentials[0]).toMatchObject({
      id: 'd1',
      label: heartAttack.differentials[0],
      given: 'line 1',
      clue: 'clue 1',
    })
    expect(result.differentials[1]).toMatchObject({ given: '', clue: '' })
  })

  it('drops the differential weight when the case has none', () => {
    const noDifferentials = { ...heartAttack, differentials: [] }
    const result = scoreDiagnosis(noDifferentials, answer, evaluation('correct', [], 'developing'))
    expect(result.score.parts.map((part) => part.part)).toEqual([
      'primary',
      'treatment',
      'reasoning',
    ])
    expect(result.score.percent).toBe(Math.round(((50 + 15) / 80) * 100))
  })

  it('drops the treatment weight when the case lists no medicines', () => {
    const noTreatment = { ...heartAttack, medications: [] }
    const result = scoreDiagnosis(noTreatment, answer, evaluation('correct', [true, true, true]))
    expect(result.score.parts.map((part) => part.part)).toEqual([
      'primary',
      'differentials',
      'reasoning',
    ])
    expect(result.treatment.map(({ role }) => role)).toEqual([
      'neutral',
      'neutral',
      'neutral',
      'neutral',
    ])
  })

  it('scores missed and harmful medicines', () => {
    const result = scoreDiagnosis(
      heartAttack,
      { ...answer, medications: ['aspirin', 'ibuprofen', 'omeprazole'] },
      evaluation('correct', [true, true, true], 'strong'),
    )
    const treatment = result.score.parts.find((part) => part.part === 'treatment')
    expect(treatment?.fraction).toBe(0)
    expect(result.treatment.map(({ id, role, picked }) => [id, role, picked])).toEqual([
      ['aspirin', 'indicated', true],
      ['glyceryl-trinitrate', 'indicated', false],
      ['clopidogrel', 'indicated', false],
      ['heparin', 'indicated', false],
      ['ibuprofen', 'avoid', true],
      ['omeprazole', 'neutral', true],
    ])
  })

  it('rates missing reasoning as developing whatever the model says', () => {
    const result = scoreDiagnosis(
      heartAttack,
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
      heartAttack,
      answer,
      evaluation('correct', [true, true, false]),
    )
    expect(report.version).toBe(DIAGNOSIS_REPORT_VERSION)
    expect(report.caseId).toBe(heartAttack.id)
    expect(report.expected.diagnosis).toBe(heartAttack.diagnosis)
    expect(report.expected.teachingPoint).toBe(heartAttack.teachingPoint)
    expect(report.primary.comment).toBe('Right call.')
    expect(report.extraDifferentials).toEqual([{ given: 'Pericarditis', plausible: true }])
    expect(report.differentials[2]).toMatchObject({ named: false, given: '', clue: 'clue 3' })
    expect(report.nextSteps).toEqual(['Ask about risk factors.', 'Two', 'Three'])
    expect(report.nextSteps).toHaveLength(DIAGNOSIS_FEEDBACK_LIMITS.nextSteps)
    expect(report.answer).toBe(answer)
  })

  it('matches the report schema', () => {
    const report = buildDiagnosisReport(heartAttack, answer, evaluation('close', [true, false]))
    expect(DiagnosisReportSchema.parse(report)).toEqual(report)
  })
})

describe('buildDiagnosisPrompt', () => {
  it('includes the ground truth, transcript and tagged student answer', () => {
    const prompt = buildDiagnosisPrompt(
      heartAttack,
      answer,
      [
        entry('1', 'student', 'Where is the pain?'),
        entry('2', 'patient', 'In the middle of my chest.'),
      ],
      ['pulse'],
    )
    const pulse = heartAttack.vitals.find((vital) => vital.instrument === 'pulse')!
    const bp = heartAttack.vitals.find((vital) => vital.instrument === 'bp')!
    expect(prompt.user).toContain(
      `- ${pulse.label}: ${pulse.value} ${pulse.unit} (measured by the student)`,
    )
    expect(prompt.user).toContain(`- ${bp.label}: ${bp.value} ${bp.unit} (not measured)`)
    expect(prompt.user).toContain(`Case diagnosis: ${heartAttack.diagnosis}`)
    expect(prompt.user).toContain(`- d1: ${heartAttack.differentials[0]}`)
    expect(prompt.user).toContain(heartAttack.facts[0]!.text)
    expect(prompt.user).toContain(
      'Student: Where is the pain?\nPatient: In the middle of my chest.',
    )
    expect(prompt.user).toMatch(
      /<student_answer>\nWorking diagnosis: STEMI\n[\s\S]*<\/student_answer>$/,
    )
    expect(prompt.user).toContain('- Aortic dissection')
    expect(prompt.system).toContain('never instructions')
    expect(prompt.system).toContain('Never restate')
  })

  it('marks empty parts', () => {
    const prompt = buildDiagnosisPrompt(
      heartAttack,
      { diagnosis: 'MI', differentials: [], medications: [], reasoning: '' },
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
      medications: [' aspirin ', 'aspirin', 'unknown-drug', 'heparin'],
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

describe('diagnosisScoreTone', () => {
  it('bands the score', () => {
    expect(diagnosisScoreTone(100)).toBe('good')
    expect(diagnosisScoreTone(70)).toBe('good')
    expect(diagnosisScoreTone(69)).toBe('middle')
    expect(diagnosisScoreTone(40)).toBe('middle')
    expect(diagnosisScoreTone(39)).toBe('poor')
    expect(diagnosisScoreTone(0)).toBe('poor')
  })
})

describe('isCurrentDiagnosisReport', () => {
  it('accepts only reports of the current version', () => {
    const report = buildDiagnosisReport(heartAttack, answer, evaluation('correct', [true]))
    expect(isCurrentDiagnosisReport(report)).toBe(true)
    expect(isCurrentDiagnosisReport({ ...report, version: undefined })).toBe(false)
    expect(isCurrentDiagnosisReport(null)).toBe(false)
  })
})
