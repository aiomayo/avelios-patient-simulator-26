import { describe, expect, it } from 'vitest'
import {
  collapseRepetition,
  createSpokenTextFilter,
  createToolSpeechLedger,
  stripStageDirections,
} from '~engine/domain/speech'

function stream(chunks: string[]): string {
  const filter = createSpokenTextFilter()
  return chunks.map((chunk) => filter.push(chunk)).join('') + filter.flush()
}

describe('stripStageDirections', () => {
  it('removes a leading stage direction', () => {
    expect(
      stripStageDirections("*takes a short, shallow breath* I can't really... it catches."),
    ).toBe("I can't really... it catches.")
  })

  it('removes directions in the middle and at the end without doubling spaces', () => {
    expect(stripStageDirections('It hurts *winces* right here. *sighs*')).toBe(
      'It hurts right here.',
    )
  })

  it('removes parenthesised and bracketed directions', () => {
    expect(stripStageDirections('(coughs) Sorry. [pauses] Go on.')).toBe('Sorry. Go on.')
  })

  it('keeps the words inside bold markers', () => {
    expect(stripStageDirections('It is **really** bad.')).toBe('It is really bad.')
  })

  it('leaves plain speech unchanged', () => {
    expect(stripStageDirections("I can't... breathe properly.")).toBe(
      "I can't... breathe properly.",
    )
  })

  it('keeps the text after a marker that never closes', () => {
    expect(stripStageDirections('About 5 * 3 times a day')).toBe('About 5 3 times a day')
  })

  it('releases text when a marker stays open for too long', () => {
    const long = 'word '.repeat(40)
    expect(stripStageDirections(`*${long}`)).toContain('word word')
  })
})

describe('createSpokenTextFilter', () => {
  it('removes a direction that is split across chunks', () => {
    expect(stream(['*takes a ', 'short breath', '* I ca', "n't really."])).toBe("I can't really.")
  })

  it('emits plain text as soon as it arrives', () => {
    const filter = createSpokenTextFilter()
    expect(filter.push('Hello ')).toBe('Hello ')
    expect(filter.push('doc')).toBe('doc')
  })

  it('holds text back while a direction is open', () => {
    const filter = createSpokenTextFilter()
    expect(filter.push('Well *sigh')).toBe('Well ')
    expect(filter.push('s* fine.')).toBe('fine.')
  })
})

describe('createSpokenTextFilter with sound tags', () => {
  const speak = (chunks: string[]) => {
    const filter = createSpokenTextFilter(['cough', 'clear throat'])
    return chunks.map((chunk) => filter.push(chunk)).join('') + filter.flush()
  }

  it('keeps a known tag and still removes other directions', () => {
    expect(speak(['It started last week. [cough] Sorry. [pauses] *winces* Go on.'])).toBe(
      'It started last week. [cough] Sorry. Go on.',
    )
  })

  it('keeps a tag that is split across chunks and normalises its spelling', () => {
    expect(speak(['[Clear', '  Throat', '] Yes.'])).toBe('[clear throat] Yes.')
  })

  it('removes every tag when none is allowed', () => {
    expect(stripStageDirections('[cough] Sorry. It hurts [sigh] here.')).toBe(
      'Sorry. It hurts here.',
    )
  })
})

describe('collapseRepetition', () => {
  it('collapses a looping phrase from the recogniser', () => {
    const looped = `Okay. ${Array.from({ length: 27 }, () => 'All right.').join(' ')}`
    expect(collapseRepetition(looped)).toBe('Okay. All right.')
  })

  it('collapses a looping single word', () => {
    expect(collapseRepetition("Okay, I'll write. Okay. Okay. Okay. Okay. Okay.")).toBe(
      "Okay, I'll write. Okay.",
    )
  })

  it('ignores case and punctuation when comparing', () => {
    expect(collapseRepetition('thank you. Thank you! thank you, thank you')).toBe('thank you.')
  })

  it('keeps natural short repetition', () => {
    expect(collapseRepetition('Okay. Okay.')).toBe('Okay. Okay.')
    expect(collapseRepetition('No, no, no. It hurts here and here.')).toBe(
      'No, no, no. It hurts here and here.',
    )
  })

  it('keeps ordinary speech unchanged', () => {
    const question = 'When did the pain start, and has it moved since then?'
    expect(collapseRepetition(question)).toBe(question)
    expect(collapseRepetition('')).toBe('')
  })
})

describe('createToolSpeechLedger', () => {
  it('remembers tool calls that followed spoken words in the same reply', () => {
    const ledger = createToolSpeechLedger()
    const reply = ledger.reply()
    reply.called('silent')
    reply.heard('   ')
    reply.called('still-silent')
    reply.heard('Alright, there you go.')
    reply.called('spoken')
    expect(ledger.spokeBefore('silent')).toBe(false)
    expect(ledger.spokeBefore('still-silent')).toBe(false)
    expect(ledger.spokeBefore('spoken')).toBe(true)
  })

  it('keeps replies apart and forgets a call once it was asked about', () => {
    const ledger = createToolSpeechLedger()
    const first = ledger.reply()
    first.heard('Sure.')
    const second = ledger.reply()
    second.called('b')
    first.called('a')
    expect(ledger.spokeBefore('b')).toBe(false)
    expect(ledger.spokeBefore('a')).toBe(true)
    expect(ledger.spokeBefore('a')).toBe(false)
  })
})
