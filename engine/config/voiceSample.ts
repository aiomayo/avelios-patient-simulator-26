export const VOICE_SAMPLE = {
  dir: '.data/voices',
  bundledDir: 'public/voice-samples',
  extension: '.wav',
  sampleRate: 24000,
  minSeconds: 5,
  maxSeconds: 15,
  maxSourceMb: 50,
  silenceLevel: 0.02,
  peakLevel: 0.9,
} as const

export const BUNDLED_SPEAKER_CLIPS = {
  female: 'agent/voices/female.wav',
  male: 'agent/voices/male.wav',
} as const
