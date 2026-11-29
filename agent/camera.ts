import { log } from '@livekit/agents'
import {
  type RemoteParticipant,
  type RemoteTrack,
  type RemoteTrackPublication,
  type Room,
  RoomEvent,
  type TrackPublication,
  TrackSource,
  VideoBufferType,
  type VideoFrame,
  type VideoFrameEvent,
  VideoRotation,
  VideoStream,
} from '@livekit/rtc-node'
import sharp from 'sharp'
import {
  CAMERA_DEFAULTS,
  type SnapshotEncoding,
  type SpeechWindow,
  pickSnapshotFrames,
  shouldSample,
  snapshotEncoding,
  trimFrames,
} from '~engine'

interface Sample {
  at: number
  frame: VideoFrame
  rotation: VideoRotation
}

export interface Snapshot {
  at: number
  jpeg: string
  width: number
}

export interface CameraFeed {
  snapshot: (speech: SpeechWindow | null, now: number) => Promise<Snapshot[]>
  close: () => void
}

const ROTATION_DEGREES: Record<VideoRotation, number> = {
  [VideoRotation.VIDEO_ROTATION_0]: 0,
  [VideoRotation.VIDEO_ROTATION_90]: 90,
  [VideoRotation.VIDEO_ROTATION_180]: 180,
  [VideoRotation.VIDEO_ROTATION_270]: 270,
}

async function encode({ frame, rotation }: Sample, encoding: SnapshotEncoding) {
  const rgba = frame.convert(VideoBufferType.RGBA)
  const { data, info } = await sharp(rgba.data, {
    raw: { width: rgba.width, height: rgba.height, channels: 4 },
  })
    .rotate(ROTATION_DEGREES[rotation])
    .resize({ width: encoding.width, withoutEnlargement: true })
    .jpeg({ quality: encoding.quality })
    .toBuffer({ resolveWithObject: true })
  return { jpeg: data.toString('base64'), width: info.width }
}

export function createCameraFeed(room: Room, identity: string): CameraFeed {
  let frames: Sample[] = []
  let reader: ReadableStreamDefaultReader<VideoFrameEvent> | null = null
  let trackSid: string | undefined

  const stop = () => {
    void reader?.cancel().catch(() => undefined)
    reader = null
    trackSid = undefined
    frames = []
  }

  const read = async (track: RemoteTrack) => {
    stop()
    trackSid = track.sid
    const current = new VideoStream(track).getReader()
    reader = current
    let lastAt: number | null = null
    try {
      for (;;) {
        const { done, value } = await current.read()
        if (done || reader !== current) return
        const now = Date.now()
        if (!shouldSample(lastAt, now, CAMERA_DEFAULTS.sampleIntervalMs)) continue
        lastAt = now
        frames = [
          ...trimFrames(frames, now, CAMERA_DEFAULTS.bufferMs),
          { at: now, frame: value.frame, rotation: value.rotation },
        ]
      }
    } catch (error) {
      if (reader === current) log().warn({ error }, 'camera stream ended')
    }
  }

  const isCamera = (publication: TrackPublication, participant: { identity: string }) =>
    participant.identity === identity && publication.source === TrackSource.SOURCE_CAMERA

  const onSubscribed = (
    track: RemoteTrack,
    publication: RemoteTrackPublication,
    participant: RemoteParticipant,
  ) => {
    if (isCamera(publication, participant)) void read(track)
  }

  const onUnsubscribed = (track: RemoteTrack) => {
    if (track.sid === trackSid) stop()
  }

  const onMuted = (publication: TrackPublication) => {
    if (publication.sid === trackSid) frames = []
  }

  room
    .on(RoomEvent.TrackSubscribed, onSubscribed)
    .on(RoomEvent.TrackUnsubscribed, onUnsubscribed)
    .on(RoomEvent.TrackMuted, onMuted)

  const student = room.remoteParticipants.get(identity)
  if (student) {
    for (const publication of student.trackPublications.values()) {
      if (publication.track && isCamera(publication, student)) void read(publication.track)
    }
  }

  return {
    async snapshot(speech, now) {
      const picks = pickSnapshotFrames(frames, speech, now, {
        maxPhotos: CAMERA_DEFAULTS.maxPhotos,
        freshMs: CAMERA_DEFAULTS.freshMs,
      })
      return Promise.all(
        picks.map(async (pick, index) => ({
          at: pick.at,
          ...(await encode(pick, snapshotEncoding(index, picks.length))),
        })),
      )
    },
    close() {
      room
        .off(RoomEvent.TrackSubscribed, onSubscribed)
        .off(RoomEvent.TrackUnsubscribed, onUnsubscribed)
        .off(RoomEvent.TrackMuted, onMuted)
      stop()
    },
  }
}
