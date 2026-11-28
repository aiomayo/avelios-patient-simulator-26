import { spawn } from 'node:child_process'
import { existsSync } from 'node:fs'
import { resolveSpeechConfig } from '~engine'

if (existsSync('.env')) process.loadEnvFile('.env')

const MLX_AUDIO_PACKAGE = 'mlx-audio[server,tts,stt]==0.6.8'
const DEFAULT_PORT = '80'

const { baseURL } = resolveSpeechConfig(process.env).tts

const { hostname, port } = new URL(baseURL)
const server = spawn(
  'uvx',
  [
    '--from',
    MLX_AUDIO_PACKAGE,
    'mlx_audio.server',
    '--host',
    hostname,
    '--port',
    port || DEFAULT_PORT,
  ],
  { stdio: 'inherit' },
)

server.on('error', (error) => {
  console.error(`Could not start uvx (${error.message}). Install uv: https://docs.astral.sh/uv/`)
  process.exit(1)
})
server.on('exit', (code) => process.exit(code ?? 0))

for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.on(signal, () => server.kill(signal))
}
