import { type ChildProcess, spawn, spawnSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import { resolve } from 'node:path'
import { resolveSpeechConfig } from '~engine'

if (existsSync('.env')) process.loadEnvFile('.env')

const MLX_AUDIO_PACKAGE = 'mlx-audio[server,tts,stt]==0.6.8'
const DEFAULT_PORT = '80'
const LOCAL_HOSTS = ['localhost', '127.0.0.1', '0.0.0.0', '[::1]']
const UV_INSTALLER_URL = 'https://astral.sh/uv/install.sh'
const LOCAL_UV_DIR = resolve('.uv')
const LOCAL_UVX = resolve(LOCAL_UV_DIR, 'uvx')

function fail(message: string): never {
  console.error(message)
  process.exit(1)
}

function skip(message: string): never {
  console.log(`Not starting a speech server: ${message}`)
  process.exit(0)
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

function startMlx(hostname: string, port: string): ChildProcess {
  if (process.platform !== 'darwin' || process.arch !== 'arm64') {
    skip(
      `SPEECH_SERVER is mlx, which needs an Apple Silicon Mac (this is ${process.platform} ${process.arch}). ` +
        'Point MLX_URL at such a Mac, or remove SPEECH_SERVER to use Speaches in Docker.',
    )
  }
  return spawn(
    findUvx(),
    ['--from', MLX_AUDIO_PACKAGE, 'mlx_audio.server', '--host', hostname, '--port', port],
    { stdio: 'inherit' },
  )
}

function startSpeaches(port: string): ChildProcess {
  if (spawnSync('docker', ['compose', 'version'], { stdio: 'ignore' }).status !== 0) {
    fail(
      'The speech server for this machine runs in Docker, and "docker compose" is not available. ' +
        'Install Docker (https://docs.docker.com/get-docker/) and make sure it is running.',
    )
  }
  return spawn('docker', ['compose', 'up', '--no-log-prefix', 'speaches'], {
    stdio: 'inherit',
    env: { ...process.env, SPEACHES_PORT: port },
  })
}

const { server: kind, tts } = resolveSpeechConfig(process.env, process)
const { hostname, port } = new URL(tts.baseURL)

if (!LOCAL_HOSTS.includes(hostname)) {
  skip(`the ${kind} server is expected at ${hostname}, which is another machine.`)
}

const server =
  kind === 'mlx' ? startMlx(hostname, port || DEFAULT_PORT) : startSpeaches(port || DEFAULT_PORT)

server.on('error', (error) => fail(`Could not start the ${kind} speech server (${error.message})`))
server.on('exit', (code) => process.exit(code ?? 0))

for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.on(signal, () => server.kill(signal))
}
