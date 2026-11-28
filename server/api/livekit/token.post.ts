import { AccessToken } from 'livekit-server-sdk'
import { getDatabase } from '~database/client'
import { findPersona } from '~database/personas'
import { CASE_ATTRIBUTE } from '~shared/constants'
import { LiveKitTokenRequestSchema } from '~shared/schemas'
import type { LiveKitTokenResponse } from '~shared/types'

export default defineEventHandler(async (event): Promise<LiveKitTokenResponse> => {
  const url = process.env.LIVEKIT_URL
  const apiKey = process.env.LIVEKIT_API_KEY
  const apiSecret = process.env.LIVEKIT_API_SECRET

  if (!url || !apiKey || !apiSecret) {
    throw createError({
      statusCode: 503,
      statusMessage: 'LiveKit is not configured (LIVEKIT_URL, LIVEKIT_API_KEY, LIVEKIT_API_SECRET)',
    })
  }

  const { room, identity, caseId } = await readValidatedBody(event, LiveKitTokenRequestSchema.parse)

  if (caseId && !findPersona(getDatabase(), caseId)) {
    throw createError({ statusCode: 404, statusMessage: `Unknown case "${caseId}"` })
  }

  const accessToken = new AccessToken(apiKey, apiSecret, {
    identity,
    ttl: '10m',
    attributes: caseId ? { [CASE_ATTRIBUTE]: caseId } : undefined,
  })
  accessToken.addGrant({ roomJoin: true, room, canPublish: true, canSubscribe: true })

  return { token: await accessToken.toJwt(), url }
})
