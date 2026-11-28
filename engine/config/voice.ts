export const VOICE_DEFAULTS = {
  llmProvider: 'ollama',
  ollamaUrl: 'http://localhost:11434',
  ollamaModel: 'vip-patient',
  ollamaBaseModel: 'llama3.2:1b',
  ollamaContextTokens: 4096,
  ollamaKeepAlive: '30m',
  maxReplyTokens: 150,
  anthropicModel: 'claude-haiku-5-5',
  anthropicReplyTokens: 400,
  anthropicEffort: 'low',
  speachesUrl: 'http://localhost:8000',
  sttModel: 'Systran/faster-whisper-base.en',
  sttProvider: 'speaches',
  hostedSttModel: 'deepgram/nova-3-medical',
  ttsVoice: 'af_heart',
  fastVoices: {
    female: { model: 'speaches-ai/piper-en_US-hfc_female-medium', voice: 'hfc_female' },
    male: { model: 'speaches-ai/piper-en_US-hfc_male-medium', voice: 'hfc_male' },
  },
  ttsProvider: 'speaches',
  expressiveTtsModel: 'xai/tts-1',
  expressiveVoices: { female: 'eve', male: 'leo' },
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

export const SPOKEN_ONLY_RULE =
  'Everything you write is read aloud by a voice, so write only the words you say. ' +
  'Never describe actions, sounds or breathing, and never use asterisks, brackets or parentheses. ' +
  'Show pain, breathlessness or hesitation through how you speak: short broken phrases and pauses written as "...".'

export const EXPRESSIVE_RULE =
  'Your voice can make real sounds through the sound markers you are given. ' +
  'Never describe an action, a sound or your breathing in words, and never use asterisks, brackets or parentheses. ' +
  'When a breath, a sigh or a cough would really be heard, use a sound marker at that point instead. ' +
  'If you are asked to breathe in and out, do it with the breathing markers and say very little.'

export const PATIENT_INSTRUCTIONS =
  'You are a patient in a medical interview with a student doctor. ' +
  'Answer in English, in one or two short spoken sentences, as a real patient would. ' +
  'Only describe your own symptoms and history. ' +
  `${SPOKEN_ONLY_RULE} ` +
  'Never give diagnoses or medical advice, and never mention that you are an AI.'
