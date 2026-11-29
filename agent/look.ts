import { llm, log, type voice } from '@livekit/agents'
import type { Room } from '@livekit/rtc-node'
import {
  CAMERA_DEFAULTS,
  CAMERA_TOOL_DESCRIPTION,
  CAMERA_TOOL_NAME,
  CameraToolSchema,
  type DebugMessage,
  SNAPSHOT_EXPIRED_NOTE,
  type SpeechWindow,
  describeSnapshot,
  keptSnapshotCalls,
  nextSpeechWindow,
} from '~engine'
import { SNAPSHOT_TOPIC } from '~shared/constants'
import type { CameraFeed } from './camera'

export type SnapshotStore = Map<string, string[]>

interface ToolResultBlock {
  type: string
  tool_use_id?: string
  content?: unknown
}

function imageBlock(jpeg: string) {
  return {
    type: 'image' as const,
    source: { type: 'base64' as const, media_type: 'image/jpeg' as const, data: jpeg },
  }
}

export function attachSnapshots(
  messages: readonly { content: unknown }[],
  chatCtx: llm.ChatContext,
  snapshots: SnapshotStore,
) {
  if (snapshots.size === 0) return
  const calls = chatCtx.items.flatMap((item) =>
    item.type === 'function_call_output' && snapshots.has(item.callId) ? [item.callId] : [],
  )
  const kept = keptSnapshotCalls(calls, CAMERA_DEFAULTS.keptCalls)
  for (const message of messages) {
    if (!Array.isArray(message.content)) continue
    for (const block of message.content as ToolResultBlock[]) {
      if (block.type !== 'tool_result' || !block.tool_use_id) continue
      const photos = snapshots.get(block.tool_use_id)
      if (!photos) continue
      const text = typeof block.content === 'string' ? block.content : ''
      if (kept.has(block.tool_use_id) && photos.length > 0) {
        block.content = [{ type: 'text', text }, ...photos.map(imageBlock)]
      } else {
        snapshots.set(block.tool_use_id, [])
        block.content = `${text} ${SNAPSHOT_EXPIRED_NOTE}`
      }
    }
  }
}

export function createSpeechTracker() {
  let window: SpeechWindow | null = null
  return {
    update({ newState, speechTimestamp, createdAt }: voice.UserStateChangedEvent) {
      window = nextSpeechWindow(window, newState, speechTimestamp ?? createdAt)
    },
    current: () => window,
  }
}

export function createLookTool(options: {
  room: Room
  camera: CameraFeed
  snapshots: SnapshotStore
  speech: () => SpeechWindow | null
  publishDebug: (message: DebugMessage) => void
}) {
  const { room, camera, snapshots, speech, publishDebug } = options
  return {
    [CAMERA_TOOL_NAME]: llm.tool({
      description: CAMERA_TOOL_DESCRIPTION,
      parameters: CameraToolSchema,
      execute: async ({ reason }, { toolCallId }) => {
        const window = speech()
        const now = Date.now()
        const shots = await camera.snapshot(window, now)
        if (shots.length > 0) {
          snapshots.set(
            toolCallId,
            shots.map((shot) => shot.jpeg),
          )
          room.localParticipant
            ?.sendText(String(now), { topic: SNAPSHOT_TOPIC })
            .catch((error: unknown) => log().warn({ error }, 'snapshot notice not sent'))
        }
        const width = shots.at(-1)?.width
        publishDebug({ kind: 'look', reason, photos: shots.length, ...(width ? { width } : {}) })
        return new llm.ToolResult(describeSnapshot(shots, window, now), { replyRequired: true })
      },
    }),
  }
}
