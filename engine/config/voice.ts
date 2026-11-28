export const VOICE_DEFAULTS = {
  llmProvider: 'ollama',
  ollamaUrl: 'http://localhost:11434',
  ollamaModel: 'llama3.2:1b',
  anthropicModel: 'claude-opus-5-5',
  speachesUrl: 'http://localhost:8000',
  sttModel: 'Systran/faster-whisper-base.en',
  ttsModel: 'speaches-ai/Kokoro-82M-v1.0-ONNX',
  ttsVoice: 'af_heart',
  language: 'en',
} as const

export const PATIENT_INSTRUCTIONS =
  'You are a patient in a medical interview with a student doctor. ' +
  'Answer in English, in one or two short spoken sentences, as a real patient would. ' +
  'Only describe your own symptoms and history. Never give diagnoses or medical advice, and never mention that you are an AI.'
