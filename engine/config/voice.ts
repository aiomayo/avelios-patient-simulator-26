export const VOICE_DEFAULTS = {
  llmProvider: 'anthropic',
  anthropicModel: 'claude-haiku-5-5',
  anthropicReplyTokens: 400,
  anthropicEffort: 'low',
  ollamaUrl: 'http://localhost:11434',
  ollamaModel: 'vip-patient',
  ollamaBaseModel: 'llama3.2:1b',
  ollamaContextTokens: 4096,
  ollamaKeepAlive: '30m',
  maxReplyTokens: 150,
  mlxUrl: 'http://localhost:8001',
  mlxTtsModel: 'mlx-community/chatterbox-turbo-4bit',
  mlxVoice: 'default',
  defaultSpeakerSex: 'female',
  mlxSampleRate: 24000,
  mlxTtsStreamingIntervalSeconds: 0.5,
  mlxSttModel: 'mlx-community/nemotron-3.5-asr-streaming-0.6b-8bit',
  mlxStreamingSttPattern: /streaming|realtime/i,
  mlxSttTurnDetection: { threshold: 0.5, prefixPaddingMs: 300, silenceDurationMs: 400 },
  speachesUrl: 'http://localhost:8000',
  speachesSttModel: 'Systran/faster-whisper-base.en',
  speachesTtsModel: 'speaches-ai/Kokoro-82M-v1.0-ONNX',
  speachesVoice: 'af_heart',
  speachesSampleRate: 24000,
  speechLoadTimeoutMs: 300000,
  language: 'en',
  turnDetector: 'v1',
  speechTimeoutMs: 15000,
  llmTimeoutMs: 8000,
  retryIntervalMs: 500,
} as const

export const TURN_DEFAULTS = {
  minEndpointingDelayMs: 300,
  maxEndpointingDelayMs: 2000,
  minInterruptionMs: 500,
  falseInterruptionTimeoutMs: 2000,
} as const

export const COMMON_VOCABULARY = [
  'paracetamol',
  'ibuprofen',
  'aspirin',
  'ramipril',
  'amlodipine',
  'bisoprolol',
  'atorvastatin',
  'simvastatin',
  'metformin',
  'insulin',
  'omeprazole',
  'salbutamol',
  'warfarin',
  'apixaban',
  'clopidogrel',
  'penicillin',
  'amoxicillin',
  'codeine',
  'morphine',
  'levothyroxine',
  'prednisolone',
  'angina',
  'asthma',
  'diabetes',
  'hypertension',
] as const

export const MAX_VOCABULARY_TERMS = 40

export const SOUND_TAGS = [
  'cough',
  'sigh',
  'sniff',
  'groan',
  'gasp',
  'clear throat',
  'chuckle',
  'laugh',
] as const

export const SOUND_TAG_RULE =
  'Everything you write is read aloud by a voice, so write only the words you say. ' +
  'Your voice can also make real sounds. ' +
  `Write one of these tags exactly as shown where the sound would really be heard: ${SOUND_TAGS.map((tag) => `[${tag}]`).join(', ')}. ` +
  'Use at most one tag in a reply, and only when it fits how you feel. ' +
  'Never describe an action, a sound or your breathing in words, and never use asterisks, parentheses or any other brackets. ' +
  'Show pain, breathlessness or hesitation through how you speak: short broken phrases and pauses written as "...".'

export const SPOKEN_ONLY_RULE =
  'Everything you write is read aloud by a voice, so write only the words you say. ' +
  'Never describe actions, sounds or breathing, and never use asterisks, brackets or parentheses. ' +
  'Show pain, breathlessness or hesitation through how you speak: short broken phrases and pauses written as "...".'

export function speechRule(soundTags: boolean): string {
  return soundTags ? SOUND_TAG_RULE : SPOKEN_ONLY_RULE
}

export function defaultPatientInstructions(soundTags: boolean): string {
  return (
    'You are a patient in a medical interview with a student doctor. ' +
    'Answer in English, in one or two short spoken sentences, as a real patient would. ' +
    'Only describe your own symptoms and history. ' +
    `${speechRule(soundTags)} ` +
    'Never give diagnoses or medical advice, and never mention that you are an AI.'
  )
}
