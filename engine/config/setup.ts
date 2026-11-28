export interface RequiredSetting {
  key: string
  description: string
}

const LIVEKIT_SOURCE = 'https://cloud.livekit.io, project settings, API Keys'

export const LIVEKIT_SETTINGS: readonly RequiredSetting[] = [
  { key: 'LIVEKIT_URL', description: `wss://<project>.livekit.cloud from ${LIVEKIT_SOURCE}` },
  { key: 'LIVEKIT_API_KEY', description: `from ${LIVEKIT_SOURCE}` },
  { key: 'LIVEKIT_API_SECRET', description: `from ${LIVEKIT_SOURCE}` },
]

export const ANTHROPIC_SETTING: RequiredSetting = {
  key: 'ANTHROPIC_API_KEY',
  description: 'from https://console.anthropic.com, API keys',
}
