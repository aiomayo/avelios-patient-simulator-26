const CLOSERS: Record<string, string> = { '*': '*', '(': ')', '[': ']' }
const MAX_DIRECTION_LENGTH = 120

export interface SpokenTextFilter {
  push(chunk: string): string
  flush(): string
}

function tagKey(text: string): string {
  return text.trim().toLowerCase().replace(/\s+/g, ' ')
}

export function createSpokenTextFilter(soundTags: readonly string[] = []): SpokenTextFilter {
  const kept = new Set(soundTags.map(tagKey))
  let closer: string | null = null
  let held = ''
  let lastEmitted = ''
  let trimNext = false

  function emit(text: string): string {
    let out = text
    if (trimNext) {
      out = out.trimStart()
      if (out.length === 0) return ''
      trimNext = false
    }
    lastEmitted = out.at(-1) ?? lastEmitted
    return out
  }

  function push(chunk: string): string {
    let out = ''
    for (const char of chunk) {
      if (closer === null) {
        const next = CLOSERS[char]
        if (next === undefined) {
          out += emit(char)
        } else {
          closer = next
          held = char
        }
        continue
      }
      if (char === closer) {
        const tag = char === ']' ? tagKey(held.slice(1)) : ''
        closer = null
        held = ''
        if (kept.has(tag)) {
          out += emit(`[${tag}]`)
          continue
        }
        trimNext = lastEmitted === '' || /\s/.test(lastEmitted)
        continue
      }
      held += char
      if (held.length > MAX_DIRECTION_LENGTH) {
        out += emit(held)
        closer = null
        held = ''
      }
    }
    return out
  }

  function flush(): string {
    if (closer !== null) trimNext = lastEmitted === '' || /\s/.test(lastEmitted)
    const out = closer === null ? '' : emit(held.slice(1))
    closer = null
    held = ''
    return out
  }

  return { push, flush }
}

export function stripStageDirections(text: string): string {
  const filter = createSpokenTextFilter()
  return (filter.push(text) + filter.flush()).trimEnd()
}

const MAX_PHRASE_WORDS = 8
const MIN_PHRASE_REPEATS = 3
const MIN_WORD_REPEATS = 4

function repeatsAt(keys: readonly string[], start: number, size: number): number {
  let repeats = 1
  for (;;) {
    const offset = start + repeats * size
    if (offset + size > keys.length) return repeats
    for (let i = 0; i < size; i++) {
      if (!keys[start + i] || keys[start + i] !== keys[offset + i]) return repeats
    }
    repeats += 1
  }
}

export function collapseRepetition(text: string): string {
  const words = text.split(/\s+/).filter(Boolean)
  const keys = words.map((word) => word.toLowerCase().replace(/[^\p{L}\p{N}']/gu, ''))
  const kept: string[] = []

  let index = 0
  while (index < words.length) {
    let advance = 1
    let keep = 1
    for (let size = 1; size <= MAX_PHRASE_WORDS; size++) {
      const repeats = repeatsAt(keys, index, size)
      if (repeats >= (size === 1 ? MIN_WORD_REPEATS : MIN_PHRASE_REPEATS)) {
        keep = size
        advance = repeats * size
        break
      }
    }
    kept.push(...words.slice(index, index + keep))
    index += advance
  }

  return kept.join(' ')
}

export interface ReplyTracker {
  heard(text: string): void
  called(callId: string): void
}

export interface ToolSpeechLedger {
  reply(): ReplyTracker
  spokeBefore(callId: string): boolean
}

export function createToolSpeechLedger(): ToolSpeechLedger {
  const spoken = new Set<string>()
  return {
    reply() {
      let said = false
      return {
        heard(text) {
          if (text.trim()) said = true
        },
        called(callId) {
          if (said) spoken.add(callId)
        },
      }
    },
    spokeBefore(callId) {
      const said = spoken.has(callId)
      spoken.delete(callId)
      return said
    },
  }
}
