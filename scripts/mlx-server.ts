import { spawn, spawnSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import { resolve } from 'node:path'
import { resolveSpeechConfig } from '~engine'

if (existsSync('.env')) process.loadEnvFile('.env')

const MLX_AUDIO_PACKAGE = 'mlx-audio[server,tts,stt]==0.6.8'
const DEFAULT_PORT = '80'
const UV_INSTALLER_URL = 'https://astral.sh/uv/install.sh'
const LOCAL_UV_DIR = resolve('.uv')
const LOCAL_UVX = resolve(LOCAL_UV_DIR, 'uvx')

function fail(message: string): never {
  console.error(message)
  process.exit(1)
}

function findUvx(): string {
  if (spawnSync('uvx', ['--version'], { stdio: 'ignore' }).status === 0) return 'uvx'
  if (existsSync(LOCAL_UVX)) return LOCAL_UVX

  console.log(`uv not found, installing it into ${LOCAL_UV_DIR}`)
  const install = spawnSync('sh', ['-c', `curl -LsSf ${UV_INSTALLER_URL} | sh`], {
    stdio: 'inherit',
    env: { ...process.env, UV_UNMANAGED_INSTALL: LOCAL_UV_DIR },
  })
  if (install.status !== 0 || !existsSync(LOCAL_UVX)) {
    fail('Could not install uv. Install it yourself: https://docs.astral.sh/uv/')
  }
  return LOCAL_UVX
}

if (process.platform !== 'darwin' || process.arch !== 'arm64') {
  console.log(
    `Not starting the speech server: MLX needs an Apple Silicon Mac (this is ${process.platform} ${process.arch}). ` +
      'Run pnpm voice:mlx on such a Mac and point MLX_URL at it.',
  )
  process.exit(0)
}

const { baseURL } = resolveSpeechConfig(process.env).tts
const { hostname, port } = new URL(baseURL)

const server = spawn(
  findUvx(),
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

server.on('error', (error) => fail(`Could not start the mlx-audio server (${error.message})`))
server.on('exit', (code) => process.exit(code ?? 0))

for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.on(signal, () => server.kill(signal))
}
