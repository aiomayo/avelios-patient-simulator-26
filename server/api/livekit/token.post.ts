import { AccessToken } from 'livekit-server-sdk'
import { LiveKitTokenRequestSchema } from '~shared/schemas'
import type { LiveKitTokenResponse } from '~shared/types'

export default defineEventHandler(async (event): Promise<LiveKitTokenResponse> => {
  const url = process.env.LIVEKIT_URL
  const apiKey = process.env.LIVEKIT_API_KEY
  const apiSecret = process.env.LIVEKIT_API_SECRET

  if (!url || !apiKey || !apiSecret) {
    throw createError({
      statusCode: 500,
      statusMessage: 'LiveKit is not configured (LIVEKIT_URL, LIVEKIT_API_KEY, LIVEKIT_API_SECRET)',
    })
  }

  const { room, identity } = await readValidatedBody(event, LiveKitTokenRequestSchema.parse)

  const accessToken = new AccessToken(apiKey, apiSecret, { identity, ttl: '10m' })
  accessToken.addGrant({ roomJoin: true, room, canPublish: true, canSubscribe: true })

  return { token: await accessToken.toJwt(), url }
})
