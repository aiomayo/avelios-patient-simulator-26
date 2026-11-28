import type { Speaker, TranscriptEntry } from '../schemas/transcript'

export interface TranscriptSegment {
  id: string
  speaker: Speaker
  text: string
  final: boolean
  at: number
  mode: 'append' | 'replace'
}

export function applySegment(
  entries: readonly TranscriptEntry[],
  segment: TranscriptSegment,
): TranscriptEntry[] {
  const index = entries.findIndex((entry) => entry.id === segment.id)

  if (index === -1) {
    if (!segment.text.trim()) return [...entries]
    return [
      ...entries,
      {
        id: segment.id,
        speaker: segment.speaker,
        text: segment.text,
        final: segment.final,
        at: segment.at,
      },
    ]
  }

  const current = entries[index]!
  const text = segment.mode === 'append' ? current.text + segment.text : segment.text

  if (!text.trim()) return entries.filter((entry) => entry.id !== segment.id)

  const next = [...entries]
  next[index] = { ...current, text, final: segment.final }
  return next
}

export function finalTranscript(entries: readonly TranscriptEntry[]): TranscriptEntry[] {
  return entries
    .map((entry) => ({ ...entry, text: entry.text.replace(/\s+/g, ' ').trim(), final: true }))
    .filter((entry) => entry.text.length > 0)
}

export interface TranscriptStats {
  durationMs: number
  studentTurns: number
  patientTurns: number
  studentWords: number
  patientWords: number
  studentShare: number
  questions: number
  openQuestions: number
  closedQuestions: number
}

const OPEN_STEM =
  /^(?:(?:and|so|ok|okay|right|now|well)[,\s]+)*(?:what|how|why|tell me|describe|explain|talk me through|walk me through|(?:can|could|would) you (?:tell|describe|explain|talk|walk))\b/i
const FOCUSED_HOW =
  /^(?:(?:and|so|ok|okay|right|now|well)[,\s]+)*how (?:long|many|much|often|old)\b/i
const QUESTION_STEM =
  /^(?:(?:and|so|ok|okay|right|now|well)[,\s]+)*(?:what|how|why|when|where|who|which|tell me|describe|explain|do|does|did|is|are|was|were|have|has|had|any|can|could|would|will)\b/i

export type QuestionKind = 'open' | 'closed' | null

export function classifyQuestion(sentence: string): QuestionKind {
  const text = sentence.trim()
  if (!text) return null
  if (!text.endsWith('?') && !QUESTION_STEM.test(text)) return null
  if (OPEN_STEM.test(text) && !FOCUSED_HOW.test(text)) return 'open'
  return 'closed'
}

function countWords(text: string): number {
  return text.split(/\s+/).filter(Boolean).length
}

function splitSentences(text: string): string[] {
  return text
    .split(/(?<=[.?!])\s+/)
    .map((sentence) => sentence.trim())
    .filter(Boolean)
}

export function transcriptStats(
  entries: readonly TranscriptEntry[],
  durationMs: number,
): TranscriptStats {
  const stats: TranscriptStats = {
    durationMs: Math.max(0, durationMs),
    studentTurns: 0,
    patientTurns: 0,
    studentWords: 0,
    patientWords: 0,
    studentShare: 0,
    questions: 0,
    openQuestions: 0,
    closedQuestions: 0,
  }

  let previous: Speaker | null = null
  for (const entry of finalTranscript(entries)) {
    const words = countWords(entry.text)
    if (entry.speaker === 'student') {
      stats.studentWords += words
      if (previous !== 'student') stats.studentTurns += 1
      for (const sentence of splitSentences(entry.text)) {
        const kind = classifyQuestion(sentence)
        if (kind === 'open') stats.openQuestions += 1
        if (kind === 'closed') stats.closedQuestions += 1
      }
    } else {
      stats.patientWords += words
      if (previous !== 'patient') stats.patientTurns += 1
    }
    previous = entry.speaker
  }

  stats.questions = stats.openQuestions + stats.closedQuestions
  const totalWords = stats.studentWords + stats.patientWords
  stats.studentShare = totalWords === 0 ? 0 : stats.studentWords / totalWords
  return stats
}
