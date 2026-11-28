import { ANTHROPIC_SETTING, LIVEKIT_SETTINGS, type RequiredSetting } from '../config/setup'

type Env = Record<string, string | undefined>

export function missingSettings(env: Env): RequiredSetting[] {
  const required =
    env.LLM_PROVIDER?.trim() === 'ollama'
      ? LIVEKIT_SETTINGS
      : [...LIVEKIT_SETTINGS, ANTHROPIC_SETTING]
  return required.filter(({ key }) => !env[key]?.trim())
}

export function setEnvValues(text: string, values: Record<string, string>): string {
  let result = text
  for (const [key, value] of Object.entries(values)) {
    const line = `${key}=${value}`
    const existing = new RegExp(`^${key}=.*$`, 'm')
    if (existing.test(result)) {
      result = result.replace(existing, () => line)
      continue
    }
    const separator = result === '' || result.endsWith('\n') ? '' : '\n'
    result = `${result}${separator}${line}\n`
  }
  return result
}
