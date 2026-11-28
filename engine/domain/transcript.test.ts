import { describe, expect, it } from 'vitest'
import {
  applySegment,
  classifyQuestion,
  finalTranscript,
  transcriptStats,
} from '~engine/domain/transcript'
import type { TranscriptEntry } from '~engine/schemas/transcript'

const entry = (
  id: string,
  speaker: TranscriptEntry['speaker'],
  text: string,
  final = true,
): TranscriptEntry => ({ id, speaker, text, final, at: 0 })

describe('applySegment', () => {
  it('adds a new entry', () => {
    const result = applySegment([], {
      id: 'a',
      speaker: 'patient',
      text: 'Hello',
      final: false,
      at: 120,
      mode: 'append',
    })
    expect(result).toEqual([{ id: 'a', speaker: 'patient', text: 'Hello', final: false, at: 120 }])
  })

  it('appends deltas to an existing entry and keeps its start time', () => {
    const start = [entry('a', 'patient', 'Hello', false)]
    const result = applySegment(start, {
      id: 'a',
      speaker: 'patient',
      text: ', doctor.',
      final: false,
      at: 900,
      mode: 'append',
    })
    expect(result[0]).toMatchObject({ text: 'Hello, doctor.', final: false, at: 0 })
  })

  it('marks an entry final with an empty closing delta', () => {
    const start = [entry('a', 'patient', 'Hello', false)]
    const result = applySegment(start, {
      id: 'a',
      speaker: 'patient',
      text: '',
      final: true,
      at: 0,
      mode: 'append',
    })
    expect(result[0]).toMatchObject({ text: 'Hello', final: true })
  })

  it('replaces the text of an interim entry', () => {
    const start = [entry('s', 'student', 'where does', false)]
    const result = applySegment(start, {
      id: 's',
      speaker: 'student',
      text: 'Where does it hurt?',
      final: true,
      at: 0,
      mode: 'replace',
    })
    expect(result).toEqual([entry('s', 'student', 'Where does it hurt?')])
  })

  it('ignores empty segments for unknown ids and drops entries replaced by nothing', () => {
    const start = [entry('s', 'student', 'um', false)]
    expect(
      applySegment(start, {
        id: 'x',
        speaker: 'student',
        text: '  ',
        final: true,
        at: 0,
        mode: 'replace',
      }),
    ).toEqual(start)
    expect(
      applySegment(start, {
        id: 's',
        speaker: 'student',
        text: '',
        final: true,
        at: 0,
        mode: 'replace',
      }),
    ).toEqual([])
  })

  it('does not mutate its input', () => {
    const start = [entry('a', 'patient', 'Hello', false)]
    applySegment(start, {
      id: 'a',
      speaker: 'patient',
      text: '!',
      final: true,
      at: 0,
      mode: 'append',
    })
    expect(start).toEqual([entry('a', 'patient', 'Hello', false)])
  })
})

describe('finalTranscript', () => {
  it('trims text, collapses whitespace and removes empty entries', () => {
    const result = finalTranscript([
      entry('a', 'patient', '  It  hurts\nhere. ', false),
      entry('b', 'student', '   '),
    ])
    expect(result).toEqual([entry('a', 'patient', 'It hurts here.')])
  })
})

describe('classifyQuestion', () => {
  it.each([
    ['What brings you in today?', 'open'],
    ['Can you tell me more about the pain?', 'open'],
    ['Tell me about your family.', 'open'],
    ['So, how are you feeling about all this?', 'open'],
    ['How long has it been going on?', 'closed'],
    ['Does it spread anywhere?', 'closed'],
    ['Do you smoke', 'closed'],
    ['Any allergies?', 'closed'],
    ['Okay, thank you.', null],
    ['I am a medical student.', null],
    ['', null],
  ] as const)('%s -> %s', (sentence, expected) => {
    expect(classifyQuestion(sentence)).toBe(expected)
  })
})

describe('transcriptStats', () => {
  it('counts turns, words and question types', () => {
    const stats = transcriptStats(
      [
        entry('1', 'patient', 'Hello, doctor.'),
        entry('2', 'student', 'Hi, I am Sam, a medical student.'),
        entry('3', 'student', 'What brings you in today?'),
        entry('4', 'patient', 'My chest hurts.'),
        entry('5', 'student', 'Does it spread anywhere? Do you feel sick?'),
        entry('6', 'patient', 'Yes, into my arm.'),
      ],
      90_000,
    )
    expect(stats).toMatchObject({
      durationMs: 90_000,
      studentTurns: 2,
      patientTurns: 3,
      openQuestions: 1,
      closedQuestions: 2,
      questions: 3,
      studentWords: 20,
      patientWords: 9,
    })
    expect(stats.studentShare).toBeCloseTo(20 / 29)
  })

  it('handles an empty transcript', () => {
    expect(transcriptStats([], -5)).toMatchObject({
      durationMs: 0,
      studentTurns: 0,
      questions: 0,
      studentShare: 0,
    })
  })
})
