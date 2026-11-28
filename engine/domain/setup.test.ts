import { describe, expect, it } from 'vitest'
import { missingSettings, setEnvValues } from './setup'

const LIVEKIT = { LIVEKIT_URL: 'wss://x', LIVEKIT_API_KEY: 'key', LIVEKIT_API_SECRET: 'secret' }

describe('missingSettings', () => {
  it('lists every key when nothing is set', () => {
    expect(missingSettings({}).map(({ key }) => key)).toEqual([
      'LIVEKIT_URL',
      'LIVEKIT_API_KEY',
      'LIVEKIT_API_SECRET',
      'ANTHROPIC_API_KEY',
    ])
  })

  it('treats empty and blank values as missing', () => {
    const missing = missingSettings({ ...LIVEKIT, LIVEKIT_URL: '', ANTHROPIC_API_KEY: '  ' })
    expect(missing.map(({ key }) => key)).toEqual(['LIVEKIT_URL', 'ANTHROPIC_API_KEY'])
  })

  it('returns nothing when all keys are set', () => {
    expect(missingSettings({ ...LIVEKIT, ANTHROPIC_API_KEY: 'sk' })).toEqual([])
  })

  it('does not ask for an Anthropic key with Ollama', () => {
    expect(missingSettings({ ...LIVEKIT, LLM_PROVIDER: 'ollama' })).toEqual([])
  })
})

describe('setEnvValues', () => {
  it('fills an empty key and leaves the other lines alone', () => {
    expect(setEnvValues('A=\nB=2\n', { A: '1' })).toBe('A=1\nB=2\n')
  })

  it('replaces an existing value', () => {
    expect(setEnvValues('A=old\n', { A: 'new' })).toBe('A=new\n')
  })

  it('appends a key that is not in the file', () => {
    expect(setEnvValues('A=1', { B: '2' })).toBe('A=1\nB=2\n')
    expect(setEnvValues('', { B: '2' })).toBe('B=2\n')
  })

  it('keeps dollar signs in the value', () => {
    expect(setEnvValues('A=\n', { A: 'a$&b$1' })).toBe('A=a$&b$1\n')
  })

  it('does not touch a key that only shares a prefix', () => {
    expect(setEnvValues('LIVEKIT_API_KEY_OLD=x\n', { LIVEKIT_API_KEY: 'y' })).toBe(
      'LIVEKIT_API_KEY_OLD=x\nLIVEKIT_API_KEY=y\n',
    )
  })
})
