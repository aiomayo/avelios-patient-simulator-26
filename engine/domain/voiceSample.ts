import { VOICE_SAMPLE } from '../config/voiceSample'
import type { PickedFile } from './avatarModel'

const BYTES_PER_MB = 1024 * 1024
const HEADER_BYTES = 44
const BYTES_PER_SAMPLE = 2
const PCM_FORMAT = 1
const INT16_MAX = 0x7fff

export const VOICE_SAMPLE_MAX_BYTES =
  HEADER_BYTES + VOICE_SAMPLE.maxSeconds * VOICE_SAMPLE.sampleRate * BYTES_PER_SAMPLE

export type VoiceSampleCheck = { ok: true; seconds: number } | { ok: false; problem: string }

export type PreparedVoiceSample =
  | { ok: true; samples: Float32Array }
  | { ok: false; problem: string }

export interface PickedAudio extends PickedFile {
  type: string
}

export function voiceSamplePaths(file: string): string[] {
  return [`${VOICE_SAMPLE.dir}/${file}`, `${VOICE_SAMPLE.bundledDir}/${file}`]
}

export function voiceSampleFileProblem(file: PickedAudio): string | null {
  if (!file.type.startsWith('audio/')) return 'Choose an audio file, for example .wav, .mp3 or .m4a'
  if (file.size === 0) return 'The file is empty'
  if (file.size > VOICE_SAMPLE.maxSourceMb * BYTES_PER_MB) {
    return `The file is larger than ${VOICE_SAMPLE.maxSourceMb} MB`
  }
  return null
}

function mixDown(channels: readonly Float32Array[]): Float32Array {
  const length = Math.min(...channels.map((channel) => channel.length))
  const mixed = new Float32Array(length)
  for (const channel of channels) {
    for (let i = 0; i < length; i += 1) mixed[i]! += channel[i]! / channels.length
  }
  return mixed
}

export function prepareVoiceSample(
  channels: readonly Float32Array[],
  sampleRate: number,
): PreparedVoiceSample {
  if (channels.length === 0) return { ok: false, problem: 'The recording has no sound' }
  const mixed = mixDown(channels)
  const loud = (value: number) => Math.abs(value) >= VOICE_SAMPLE.silenceLevel
  const start = mixed.findIndex(loud)
  if (start < 0) return { ok: false, problem: 'The recording is silent' }
  const end = mixed.findLastIndex(loud) + 1
  const kept = mixed.subarray(start, Math.min(end, start + VOICE_SAMPLE.maxSeconds * sampleRate))
  if (kept.length < VOICE_SAMPLE.minSeconds * sampleRate) {
    return { ok: false, problem: `Use at least ${VOICE_SAMPLE.minSeconds} seconds of speech` }
  }
  const peak = kept.reduce((top, value) => Math.max(top, Math.abs(value)), 0)
  const gain = VOICE_SAMPLE.peakLevel / peak
  return { ok: true, samples: kept.map((value) => value * gain) }
}

export function encodeWav(samples: Float32Array, sampleRate: number): Uint8Array {
  const dataBytes = samples.length * BYTES_PER_SAMPLE
  const bytes = new Uint8Array(HEADER_BYTES + dataBytes)
  const view = new DataView(bytes.buffer)
  const text = (offset: number, value: string) => {
    for (let i = 0; i < value.length; i += 1) view.setUint8(offset + i, value.charCodeAt(i))
  }
  text(0, 'RIFF')
  view.setUint32(4, HEADER_BYTES - 8 + dataBytes, true)
  text(8, 'WAVE')
  text(12, 'fmt ')
  view.setUint32(16, 16, true)
  view.setUint16(20, PCM_FORMAT, true)
  view.setUint16(22, 1, true)
  view.setUint32(24, sampleRate, true)
  view.setUint32(28, sampleRate * BYTES_PER_SAMPLE, true)
  view.setUint16(32, BYTES_PER_SAMPLE, true)
  view.setUint16(34, BYTES_PER_SAMPLE * 8, true)
  text(36, 'data')
  view.setUint32(40, dataBytes, true)
  samples.forEach((value, i) => {
    const clamped = Math.max(-1, Math.min(1, value))
    view.setInt16(HEADER_BYTES + i * BYTES_PER_SAMPLE, Math.round(clamped * INT16_MAX), true)
  })
  return bytes
}

export function voiceSampleSizeProblem(size: number): string | null {
  if (size === 0) return 'The file is empty'
  if (size > VOICE_SAMPLE_MAX_BYTES) {
    return `The sample is longer than ${VOICE_SAMPLE.maxSeconds} seconds`
  }
  return null
}

export function checkVoiceSample(bytes: Uint8Array): VoiceSampleCheck {
  const tooBig = voiceSampleSizeProblem(bytes.byteLength)
  if (tooBig) return { ok: false, problem: tooBig }
  const invalid = { ok: false, problem: 'The sample is not a mono 16-bit WAV file' } as const
  if (bytes.byteLength < HEADER_BYTES) return invalid
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  const text = (offset: number) => String.fromCharCode(...bytes.subarray(offset, offset + 4))
  if (text(0) !== 'RIFF' || text(8) !== 'WAVE' || text(12) !== 'fmt ' || text(36) !== 'data') {
    return invalid
  }
  const format = view.getUint16(20, true)
  const channels = view.getUint16(22, true)
  const rate = view.getUint32(24, true)
  const bits = view.getUint16(34, true)
  const dataBytes = view.getUint32(40, true)
  if (format !== PCM_FORMAT || channels !== 1 || bits !== BYTES_PER_SAMPLE * 8) return invalid
  if (rate !== VOICE_SAMPLE.sampleRate || HEADER_BYTES + dataBytes > bytes.byteLength) {
    return invalid
  }
  const seconds = dataBytes / BYTES_PER_SAMPLE / rate
  if (seconds < VOICE_SAMPLE.minSeconds) {
    return { ok: false, problem: `Use at least ${VOICE_SAMPLE.minSeconds} seconds of speech` }
  }
  return { ok: true, seconds }
}
