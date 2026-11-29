import { describe, expect, it } from 'vitest'
import { FACT_TRANSPARENCY } from '../config/cases'
import { blankFact, factDisclosure, tidyFacts } from './fact'

describe('blankFact', () => {
  it('starts empty and shared only when asked', () => {
    expect(blankFact()).toEqual({ text: '', transparency: FACT_TRANSPARENCY.blank })
    expect(factDisclosure(blankFact().transparency)).toBe('asked')
  })

  it('returns a fresh object each time', () => {
    const first = blankFact()
    first.text = 'changed'
    expect(blankFact().text).toBe('')
  })
})

describe('factDisclosure', () => {
  it.each([
    [1, 'volunteered'],
    [0.95, 'asked'],
    [0.05, 'asked'],
    [0, 'avoided'],
  ] as const)('reads %s as %s', (transparency, disclosure) => {
    expect(factDisclosure(transparency)).toBe(disclosure)
  })
})

describe('tidyFacts', () => {
  it('trims text, drops blank facts and keeps transparency', () => {
    expect(
      tidyFacts([
        { text: ' first ', transparency: 0.2 },
        { text: '   ', transparency: 1 },
      ]),
    ).toEqual([{ text: 'first', transparency: 0.2 }])
  })

  it('clamps transparency into the unit range', () => {
    expect(
      tidyFacts([
        { text: 'high', transparency: 1.4 },
        { text: 'low', transparency: -0.3 },
      ]),
    ).toEqual([
      { text: 'high', transparency: 1 },
      { text: 'low', transparency: 0 },
    ])
  })
})
