import { existsSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { type JobContext, ServerOptions, cli, defineAgent, log } from '@livekit/agents'
import { APP_NAME } from '~shared/constants'

if (existsSync('.env')) process.loadEnvFile('.env')

const REQUIRED_ENV = ['LIVEKIT_URL', 'LIVEKIT_API_KEY', 'LIVEKIT_API_SECRET'] as const
const missing = REQUIRED_ENV.filter((name) => !process.env[name])
if (missing.length > 0) {
  console.error(
    `[${APP_NAME}] Cannot start agent: missing environment variable(s) ${missing.join(', ')}.\n` +
      'Copy .env.example to .env and fill in your LiveKit Cloud keys (see README).',
  )
  process.exit(1)
}

export default defineAgent({
  entry: async (ctx: JobContext) => {
    await ctx.connect()
    log().info(`agent joined ${ctx.room.name}`)
  },
})

cli.runApp(new ServerOptions({ agent: fileURLToPath(import.meta.url) }))
