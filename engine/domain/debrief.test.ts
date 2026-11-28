import { describe, expect, it } from 'vitest'
import { PATIENT_CASES } from '~engine/config/cases'
import {
  buildDebriefPrompt,
  buildDebriefReport,
  formatTranscript,
  hasEnoughToEvaluate,
  resolveDebriefConfig,
  scoreDebrief,
} from '~engine/domain/debrief'
import { type DebriefEvaluation, DebriefRequestSchema, type Verdict } from '~engine/schemas/debrief'
import type { TranscriptEntry } from '~engine/schemas/transcript'

const heartAttack = PATIENT_CASES.find((patientCase) => patientCase.id === 'gertrud-heart-attack')!

const entry = (id: string, speaker: TranscriptEntry['speaker'], text: string): TranscriptEntry => ({
  id,
  speaker,
  text,
  final: true,
  at: 0,
})

const evaluation = (verdicts: Record<string, Verdict>): DebriefEvaluation => ({
  items: Object.entries(verdicts).map(([id, verdict]) => ({ id, verdict, evidence: `"${id}"` })),
  communication: { empathy: 'competent', structure: 'strong', clarity: 'developing' },
  strengths: [' You opened well. ', ''],
  improvements: ['Ask about family history.'],
  summary: ' A focused history. ',
})

describe('scoreDebrief', () => {
  it('scores covered as 1, partial as 0.5 and missed as 0', () => {
    const score = scoreDebrief(
      heartAttack,
      evaluation({ intro: 'covered', open: 'partial', onset: 'missed' }),
    )
    expect(score.earned).toBe(1.5)
    expect(score.possible).toBe(heartAttack.checklist.length)
    expect(score.percent).toBe(Math.round((1.5 / heartAttack.checklist.length) * 100))
    expect(score.covered).toBe(1)
    expect(score.partial).toBe(1)
    expect(score.missed).toBe(heartAttack.checklist.length - 2)
  })

  it('gives 100 when everything is covered', () => {
    const all = Object.fromEntries(
      heartAttack.checklist.map((item) => [item.id, 'covered' as const]),
    )
    expect(scoreDebrief(heartAttack, evaluation(all)).percent).toBe(100)
  })

  it('treats items without a verdict as missed and ignores unknown ids', () => {
    const score = scoreDebrief(heartAttack, evaluation({ 'not-an-item': 'covered' }))
    expect(score.earned).toBe(0)
    expect(score.percent).toBe(0)
    expect(score.categories.flatMap((category) => category.items)).toHaveLength(
      heartAttack.checklist.length,
    )
  })

  it('uses the first verdict when an id is repeated', () => {
    const repeated = evaluation({ intro: 'missed' })
    repeated.items.push({ id: 'intro', verdict: 'covered', evidence: 'x' })
    expect(scoreDebrief(heartAttack, repeated).earned).toBe(0)
  })

  it('groups items by category in checklist order and drops evidence for missed items', () => {
    const score = scoreDebrief(heartAttack, evaluation({ intro: 'covered', pmh: 'missed' }))
    expect(score.categories.map((category) => category.category)).toEqual([
      'rapport',
      'complaint',
      'red-flags',
      'background',
      'perspective',
    ])
    const rapport = score.categories[0]!
    expect(rapport).toMatchObject({ earned: 1, possible: 2, label: 'Opening and rapport' })
    expect(rapport.items[0]).toMatchObject({ id: 'intro', evidence: '"intro"' })
    const pmh = score.categories
      .flatMap((category) => category.items)
      .find((item) => item.id === 'pmh')
    expect(pmh?.evidence).toBe('')
  })
})

describe('buildDebriefReport', () => {
  it('adds the hidden case details and cleans up lists', () => {
    const report = buildDebriefReport(heartAttack, evaluation({ intro: 'covered' }))
    expect(report.diagnosis).toBe(heartAttack.diagnosis)
    expect(report.differentials).toEqual(heartAttack.differentials)
    expect(report.strengths).toEqual(['You opened well.'])
    expect(report.summary).toBe('A focused history.')
    expect(report.communication.structure).toBe('strong')
  })
})

describe('buildDebriefPrompt', () => {
  const transcript = [
    entry('1', 'patient', 'Hello, doctor.'),
    entry('2', 'student', '  What brings you in?  '),
  ]

  it('lists every checklist id and the formatted transcript', () => {
    const prompt = buildDebriefPrompt(heartAttack, transcript)
    for (const item of heartAttack.checklist) expect(prompt.user).toContain(`- ${item.id}: `)
    expect(prompt.user).toContain('Patient: Hello, doctor.\nStudent: What brings you in?')
    expect(prompt.user).toContain(heartAttack.diagnosis)
    expect(prompt.system).toContain('covered')
  })
})

describe('formatTranscript', () => {
  it('skips empty entries', () => {
    expect(formatTranscript([entry('1', 'student', ' '), entry('2', 'patient', 'Yes.')])).toBe(
      'Patient: Yes.',
    )
  })
})

describe('hasEnoughToEvaluate', () => {
  it('needs a minimum number of student words', () => {
    expect(hasEnoughToEvaluate([entry('1', 'student', 'Hello there.')])).toBe(false)
    expect(
      hasEnoughToEvaluate([
        entry('1', 'patient', 'A very long answer from the patient that does not count at all.'),
        entry('2', 'student', 'Hello, I am Sam, a medical student. What brings you in today?'),
      ]),
    ).toBe(true)
  })
})

describe('resolveDebriefConfig', () => {
  it('defaults the model and leaves the key undefined', () => {
    expect(resolveDebriefConfig({})).toEqual({ apiKey: undefined, model: 'claude-opus-5-5' })
    expect(resolveDebriefConfig({ ANTHROPIC_API_KEY: ' ', DEBRIEF_MODEL: '' })).toEqual({
      apiKey: undefined,
      model: 'claude-opus-5-5',
    })
  })

  it('reads the key and a model override', () => {
    expect(
      resolveDebriefConfig({ ANTHROPIC_API_KEY: ' key ', DEBRIEF_MODEL: 'claude-sonnet-5-5' }),
    ).toEqual({ apiKey: 'key', model: 'claude-sonnet-5-5' })
  })
})

describe('DebriefRequestSchema', () => {
  it('accepts a valid request and rejects an oversized transcript', () => {
    const valid = {
      caseId: 'gertrud-heart-attack',
      transcript: [entry('1', 'student', 'Hi')],
      durationMs: 5,
    }
    expect(DebriefRequestSchema.safeParse(valid).success).toBe(true)
    const tooMany = Array.from({ length: 401 }, (_, index) => entry(String(index), 'student', 'Hi'))
    expect(DebriefRequestSchema.safeParse({ ...valid, transcript: tooMany }).success).toBe(false)
    expect(DebriefRequestSchema.safeParse({ ...valid, caseId: '' }).success).toBe(false)
  })
})
