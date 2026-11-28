import { CHECKLIST_CATEGORY_LABELS } from '../config/cases'
import { DEBRIEF_DEFAULTS, VERDICT_POINTS } from '../config/debrief'
import { CHECKLIST_CATEGORIES, type ChecklistCategory, type PatientCase } from '../schemas/case'
import { type DebriefEvaluation, DebriefEnvSchema, type Verdict } from '../schemas/debrief'
import type { TranscriptEntry } from '../schemas/transcript'
import { finalTranscript, transcriptStats } from './transcript'

export interface DebriefItemResult {
  id: string
  category: ChecklistCategory
  label: string
  verdict: Verdict
  evidence: string
}

export interface DebriefCategoryResult {
  category: ChecklistCategory
  label: string
  earned: number
  possible: number
  items: DebriefItemResult[]
}

export interface DebriefScore {
  percent: number
  earned: number
  possible: number
  covered: number
  partial: number
  missed: number
  categories: DebriefCategoryResult[]
}

export interface DebriefReport {
  caseId: string
  score: DebriefScore
  communication: DebriefEvaluation['communication']
  strengths: string[]
  improvements: string[]
  summary: string
  diagnosis: string
  differentials: string[]
  teachingPoint: string
}

export interface DebriefConfig {
  apiKey: string | undefined
  model: string
}

export interface DebriefPrompt {
  system: string
  user: string
}

export function resolveDebriefConfig(env: Record<string, string | undefined>): DebriefConfig {
  const parsed = DebriefEnvSchema.parse(env)
  return { apiKey: parsed.ANTHROPIC_API_KEY || undefined, model: parsed.DEBRIEF_MODEL }
}

export function hasEnoughToEvaluate(entries: readonly TranscriptEntry[]): boolean {
  return transcriptStats(entries, 0).studentWords >= DEBRIEF_DEFAULTS.minStudentWords
}

export function formatTranscript(entries: readonly TranscriptEntry[]): string {
  return finalTranscript(entries)
    .map((entry) => `${entry.speaker === 'student' ? 'Student' : 'Patient'}: ${entry.text}`)
    .join('\n')
}

export function buildDebriefPrompt(
  patientCase: PatientCase,
  entries: readonly TranscriptEntry[],
): DebriefPrompt {
  const checklist = patientCase.checklist.map((item) => `- ${item.id}: ${item.label}`).join('\n')

  const system = [
    'You are a clinical skills tutor assessing how a medical student took a history from a simulated patient. The student spoke to the patient by voice, and the transcript comes from speech recognition, so expect small transcription errors and judge the intent of a question, not its spelling.',
    [
      'Go through the checklist and give every item one verdict:',
      '- covered: the student clearly asked about it or did it.',
      '- partial: the student touched on it but left out an important part, or the patient brought it up and the student did not follow up.',
      '- missed: the student did not address it.',
    ].join('\n'),
    'Judge only what the student said. Information the patient volunteered does not count as the student asking. Return every checklist id exactly once and no other ids.',
    'For evidence, quote the student from the transcript word for word, in at most 20 words. Use an empty string when the item was missed. Never invent a quote.',
    'Rate empathy, structure and clarity as developing, competent or strong. Empathy is about acknowledging what the patient feels. Structure is about a logical order and signposting. Clarity is about plain language and one question at a time.',
    'Give two or three strengths and two or three improvements. Each is one sentence, specific to this conversation, written to the student as "you". For an improvement, say what to ask next time. The summary is two sentences. Write plainly, without praise the transcript does not support.',
  ].join('\n\n')

  const user = [
    `Patient: ${patientCase.name}, ${patientCase.age}, ${patientCase.setting}. Presenting complaint: ${patientCase.complaint}.`,
    `Diagnosis the case is built around: ${patientCase.diagnosis}.`,
    `Checklist:\n${checklist}`,
    `Transcript:\n${formatTranscript(entries)}`,
  ].join('\n\n')

  return { system, user }
}

export function scoreDebrief(
  patientCase: PatientCase,
  evaluation: DebriefEvaluation,
): DebriefScore {
  const verdicts = new Map<string, DebriefEvaluation['items'][number]>()
  for (const item of evaluation.items) {
    if (!verdicts.has(item.id)) verdicts.set(item.id, item)
  }

  const items: DebriefItemResult[] = patientCase.checklist.map((item) => {
    const judged = verdicts.get(item.id)
    const verdict = judged?.verdict ?? 'missed'
    return {
      id: item.id,
      category: item.category,
      label: item.label,
      verdict,
      evidence: verdict === 'missed' ? '' : (judged?.evidence.trim() ?? ''),
    }
  })

  const categories: DebriefCategoryResult[] = CHECKLIST_CATEGORIES.map((category) => {
    const inCategory = items.filter((item) => item.category === category)
    return {
      category,
      label: CHECKLIST_CATEGORY_LABELS[category],
      earned: inCategory.reduce((sum, item) => sum + VERDICT_POINTS[item.verdict], 0),
      possible: inCategory.length,
      items: inCategory,
    }
  }).filter((category) => category.possible > 0)

  const earned = items.reduce((sum, item) => sum + VERDICT_POINTS[item.verdict], 0)
  const possible = items.length
  const count = (verdict: Verdict) => items.filter((item) => item.verdict === verdict).length

  return {
    percent: possible === 0 ? 0 : Math.round((earned / possible) * 100),
    earned,
    possible,
    covered: count('covered'),
    partial: count('partial'),
    missed: count('missed'),
    categories,
  }
}

export function buildDebriefReport(
  patientCase: PatientCase,
  evaluation: DebriefEvaluation,
): DebriefReport {
  const clean = (lines: string[]) => lines.map((line) => line.trim()).filter(Boolean)
  return {
    caseId: patientCase.id,
    score: scoreDebrief(patientCase, evaluation),
    communication: evaluation.communication,
    strengths: clean(evaluation.strengths),
    improvements: clean(evaluation.improvements),
    summary: evaluation.summary.trim(),
    diagnosis: patientCase.diagnosis,
    differentials: patientCase.differentials,
    teachingPoint: patientCase.teachingPoint,
  }
}
