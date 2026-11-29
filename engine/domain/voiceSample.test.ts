import { describe, expect, it } from 'vitest'
import { VOICE_SAMPLE } from '~engine/config/voiceSample'
import {
  checkVoiceSample,
  encodeWav,
  prepareVoiceSample,
  voiceSampleFileProblem,
  voiceSamplePaths,
} from '~engine/domain/voiceSample'

const RATE = VOICE_SAMPLE.sampleRate

function tone(seconds: number, level = 0.5): Float32Array {
  return Float32Array.from(
    { length: Math.round(seconds * RATE) },
    (_, i) => Math.sin((2 * Math.PI * 140 * i) / RATE) * level,
  )
}

function padded(seconds: number, silence: number): Float32Array {
  const quiet = new Float32Array(Math.round(silence * RATE))
  return Float32Array.from([...quiet, ...tone(seconds), ...quiet])
}

describe('voiceSampleFileProblem', () => {
  it('accepts any audio file the browser can decode', () => {
    expect(voiceSampleFileProblem({ name: 'doom.mp3', size: 1000, type: 'audio/mpeg' })).toBeNull()
    expect(voiceSampleFileProblem({ name: 'doom.m4a', size: 1000, type: 'audio/mp4' })).toBeNull()
  })

  it('rejects other files, empty files and huge files', () => {
    expect(
      voiceSampleFileProblem({ name: 'doom.glb', size: 1000, type: 'model/gltf-binary' }),
    ).toMatch(/audio file/)
    expect(voiceSampleFileProblem({ name: 'doom.wav', size: 0, type: 'audio/wav' })).toMatch(
      /empty/,
    )
    expect(
      voiceSampleFileProblem({ name: 'doom.wav', size: 51 * 1024 * 1024, type: 'audio/wav' }),
    ).toMatch(/50 MB/)
  })
})

describe('prepareVoiceSample', () => {
  it('mixes stereo down, trims silence and normalises the peak', () => {
    const left = padded(6, 1)
    const right = padded(6, 1)
    const prepared = prepareVoiceSample([left, right], RATE)
    if (!prepared.ok) throw new Error(prepared.problem)
    expect(prepared.samples.length / RATE).toBeCloseTo(6, 1)
    const peak = prepared.samples.reduce((top, value) => Math.max(top, Math.abs(value)), 0)
    expect(peak).toBeCloseTo(VOICE_SAMPLE.peakLevel, 3)
  })

  it('keeps only the first seconds of a long recording', () => {
    const prepared = prepareVoiceSample([tone(40)], RATE)
    if (!prepared.ok) throw new Error(prepared.problem)
    expect(prepared.samples.length).toBe(VOICE_SAMPLE.maxSeconds * RATE)
  })

  it('rejects silent and short recordings', () => {
    expect(prepareVoiceSample([new Float32Array(RATE * 10)], RATE)).toEqual({
      ok: false,
      problem: 'The recording is silent',
    })
    expect(prepareVoiceSample([padded(2, 3)], RATE)).toEqual({
      ok: false,
      problem: 'Use at least 5 seconds of speech',
    })
    expect(prepareVoiceSample([], RATE).ok).toBe(false)
  })
})

describe('checkVoiceSample', () => {
  it('accepts the WAV file the editor encodes', () => {
    expect(checkVoiceSample(encodeWav(tone(8), RATE))).toEqual({ ok: true, seconds: 8 })
  })

  it('rejects files that are not mono 16-bit WAV at the speech rate', () => {
    const wrongRate = encodeWav(tone(8), 16000)
    expect(checkVoiceSample(wrongRate).ok).toBe(false)
    const notWav = encodeWav(tone(8), RATE)
    notWav.set(new TextEncoder().encode('JUNK'), 8)
    expect(checkVoiceSample(notWav).ok).toBe(false)
    expect(checkVoiceSample(new Uint8Array(10)).ok).toBe(false)
  })

  it('rejects samples that are too short or too long', () => {
    expect(checkVoiceSample(encodeWav(tone(2), RATE))).toEqual({
      ok: false,
      problem: 'Use at least 5 seconds of speech',
    })
    expect(checkVoiceSample(encodeWav(tone(20), RATE))).toEqual({
      ok: false,
      problem: 'The sample is longer than 15 seconds',
    })
  })
})

describe('voiceSamplePaths', () => {
  it('looks in the upload folder before the samples shipped with the app', () => {
    expect(voiceSamplePaths('doom.wav')).toEqual([
      '.data/voices/doom.wav',
      'public/voice-samples/doom.wav',
    ])
  })
})
