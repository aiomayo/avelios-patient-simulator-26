import type { Participant, Room } from 'livekit-client'
import { BodyMoveSchema } from '~engine/schemas/avatar'
import { BODY_RPC_METHOD, CAMERA_ATTRIBUTE, DEBUG_TOPIC, SNAPSHOT_TOPIC } from '~shared/constants'
import type { LiveKitTokenResponse } from '~shared/types'

type LiveKit = typeof import('livekit-client')

interface Meter {
  calculateVolume: () => number
  cleanup: () => Promise<void>
}

const TRANSCRIPTION_TOPIC = 'lk.transcription'
const CHAT_TOPIC = 'lk.chat'
const SEGMENT_ID_ATTRIBUTE = 'lk.segment_id'
const FINAL_ATTRIBUTE = 'lk.transcription_final'
const AGENT_STATE_ATTRIBUTE = 'lk.agent.state'
const EXPRESSION_ATTRIBUTE = 'lk.expression'
const LEVEL_GAIN = 2.5

function hostOf(url: string): string {
  try {
    return new URL(url).host
  } catch {
    return url
  }
}

function cameraProblem(error: unknown): string {
  if (error instanceof Error && error.name === 'NotAllowedError') {
    return 'Allow camera access in your browser to show yourself to the patient.'
  }
  if (error instanceof Error && error.name === 'NotFoundError') return 'No camera was found.'
  return error instanceof Error ? error.message : 'The camera could not start.'
}

function toFailure(error: unknown): InterviewFailure {
  if (error instanceof Error) {
    if (error.name === 'NotAllowedError') return { kind: 'mic-denied' }
    if (error.name === 'NotFoundError') return { kind: 'mic-missing' }
  }
  const status = (error as { statusCode?: number } | null)?.statusCode
  if (status === 503) return { kind: 'not-configured' }
  return { kind: 'connection', detail: error instanceof Error ? error.message : undefined }
}

export function useInterviewRoom(): InterviewDriver {
  const store = useInterviewStore()
  const debug = useDebugStore()
  const toast = useToast()
  let livekit: Promise<LiveKit> | null = null
  let room: Room | null = null
  let micReady = false
  let cameraBusy = false
  let stopped = false
  let phaseBeforeReconnect: InterviewPhase = 'live'
  let patientMeter: Meter | null = null
  let studentMeter: Meter | null = null
  const audioElements = new Set<HTMLMediaElement>()
  const patientTrack = shallowRef<MediaStreamTrack | null>(null)
  const studentVideo = shallowRef<MediaStreamTrack | null>(null)

  function load() {
    livekit ??= import('livekit-client').catch((error: unknown) => {
      livekit = null
      throw error
    })
    return livekit
  }

  onMounted(() => {
    load().catch(() => undefined)
  })

  function goLive() {
    if (store.phase === 'waiting') store.setPhase('live')
  }

  function syncPatient(participant: Participant) {
    if (!participant.isAgent) return
    store.cameraAvailable = participant.attributes[CAMERA_ATTRIBUTE] === 'on'
    const state = participant.attributes[AGENT_STATE_ATTRIBUTE]
    if (!isPatientState(state)) return
    store.setPatientState(state)
    if (state !== 'initializing') goLive()
  }

  async function release() {
    const meters = [patientMeter, studentMeter]
    patientMeter = null
    studentMeter = null
    patientTrack.value = null
    studentVideo.value = null
    store.cameraOn = false
    for (const element of audioElements) element.remove()
    audioElements.clear()
    await Promise.allSettled(meters.map((meter) => meter?.cleanup()))
    const current = room
    room = null
    micReady = false
    await current?.disconnect()
  }

  async function abort(failure: InterviewFailure) {
    if (stopped) return
    stopped = true
    await release()
    store.fail(failure)
  }

  function listen(next: Room, lk: LiveKit) {
    const { ConnectionState, RemoteAudioTrack, RoomEvent, RpcError, Track, createAudioAnalyser } =
      lk

    next
      .on(RoomEvent.TrackSubscribed, (track) => {
        if (!(track instanceof RemoteAudioTrack)) return
        const element = track.attach()
        document.body.appendChild(element)
        audioElements.add(element)
        void patientMeter?.cleanup()
        patientMeter = createAudioAnalyser(track, { smoothingTimeConstant: 0.5 })
        patientTrack.value = track.mediaStreamTrack
      })
      .on(RoomEvent.TrackUnsubscribed, (track) => {
        if (patientTrack.value === track.mediaStreamTrack) patientTrack.value = null
        for (const element of track.detach()) {
          element.remove()
          audioElements.delete(element)
        }
      })
      .on(RoomEvent.LocalTrackPublished, (publication) => {
        if (publication.source !== Track.Source.Microphone || !publication.audioTrack) return
        void studentMeter?.cleanup()
        studentMeter = createAudioAnalyser(publication.audioTrack, { smoothingTimeConstant: 0.5 })
      })
      .on(RoomEvent.ActiveSpeakersChanged, (speakers) => {
        store.setStudentSpeaking(speakers.some((speaker) => speaker.isLocal))
      })
      .on(RoomEvent.ParticipantConnected, syncPatient)
      .on(RoomEvent.ParticipantAttributesChanged, (_changed, participant) => {
        syncPatient(participant)
      })
      .on(RoomEvent.ParticipantDisconnected, (participant) => {
        if (participant.isAgent) void abort({ kind: 'disconnected' })
      })
      .on(RoomEvent.ConnectionStateChanged, (state) => {
        debug.connection = state
        if (stopped) return
        if (
          state === ConnectionState.Reconnecting ||
          state === ConnectionState.SignalReconnecting
        ) {
          if (store.phase !== 'reconnecting') phaseBeforeReconnect = store.phase
          store.setPhase('reconnecting')
        } else if (state === ConnectionState.Connected && store.phase === 'reconnecting') {
          store.setPhase(phaseBeforeReconnect)
        }
      })
      .on(RoomEvent.AudioPlaybackStatusChanged, () => {
        store.audioBlocked = !next.canPlaybackAudio
      })
      .on(RoomEvent.Disconnected, () => {
        void abort({ kind: 'disconnected' })
      })

    next.registerTextStreamHandler(TRANSCRIPTION_TOPIC, async (reader, participantInfo) => {
      const attributes = reader.info.attributes ?? {}
      const id = attributes[SEGMENT_ID_ATTRIBUTE] ?? reader.info.id
      try {
        if (participantInfo.identity === next.localParticipant.identity) {
          const text = await reader.readAll()
          store.pushSegment({
            id,
            speaker: 'student',
            text,
            final: attributes[FINAL_ATTRIBUTE] === 'true',
            mode: 'replace',
          })
          return
        }
        goLive()
        store.setPatientExpression(attributes[EXPRESSION_ATTRIBUTE])
        for await (const chunk of reader) {
          store.pushSegment({ id, speaker: 'patient', text: chunk, final: false, mode: 'append' })
        }
        store.pushSegment({ id, speaker: 'patient', text: '', final: true, mode: 'append' })
      } catch (error) {
        if (!stopped) console.warn('Transcript stream ended early', error)
      }
    })

    next.registerTextStreamHandler(DEBUG_TOPIC, async (reader) => {
      try {
        debug.receive(await reader.readAll())
      } catch (error) {
        if (!stopped) console.warn('Debug stream ended early', error)
      }
    })

    next.registerTextStreamHandler(SNAPSHOT_TOPIC, async (reader) => {
      try {
        await reader.readAll()
        store.snapshotAt = Date.now()
      } catch (error) {
        if (!stopped) console.warn('Snapshot notice ended early', error)
      }
    })

    next.registerRpcMethod(BODY_RPC_METHOD, async ({ payload }) => {
      let data: unknown
      try {
        data = JSON.parse(payload)
      } catch {
        throw new RpcError(RpcError.ErrorCode.APPLICATION_ERROR, 'Body move is not JSON')
      }
      const move = BodyMoveSchema.safeParse(data)
      if (!move.success) {
        throw new RpcError(RpcError.ErrorCode.APPLICATION_ERROR, 'Body move is not valid')
      }
      store.moveBody(move.data)
      return 'ok'
    })
  }

  async function start() {
    const patient = store.patient
    if (!patient) return
    stopped = false
    debug.reset()
    store.setPhase('connecting')

    try {
      const lk = await load()
      const id = crypto.randomUUID().slice(0, 8)
      const next = new lk.Room()
      room = next
      listen(next, lk)
      next.startAudio().catch(() => undefined)

      const name = `vip-${patient.id}-${id}`
      const identity = `student-${id}`
      const { token, url } = await $fetch<LiveKitTokenResponse>('/api/livekit/token', {
        method: 'POST',
        body: { room: name, identity, caseId: patient.id },
      })
      if (stopped) return
      debug.session = { room: name, identity, server: hostOf(url), simulated: false }

      await next.connect(url, token)
      await next.localParticipant.setMicrophoneEnabled(!store.muted)
      if (stopped) return
      micReady = true
      if (next.localParticipant.isMicrophoneEnabled === store.muted) {
        await next.localParticipant.setMicrophoneEnabled(!store.muted)
      }

      store.audioBlocked = !next.canPlaybackAudio
      store.setPhase('waiting')
      for (const participant of next.remoteParticipants.values()) syncPatient(participant)
    } catch (error) {
      await abort(toFailure(error))
    }
  }

  async function stop() {
    stopped = true
    await release()
  }

  async function setMuted(muted: boolean) {
    store.muted = muted
    if (!room || !micReady) return
    try {
      await room.localParticipant.setMicrophoneEnabled(!muted)
    } catch (error) {
      await abort(toFailure(error))
    }
  }

  async function setCamera(on: boolean) {
    const current = room
    if (!current || cameraBusy) return
    cameraBusy = true
    store.cameraOn = on
    try {
      const { Track, VideoPresets } = await load()
      await current.localParticipant.setCameraEnabled(on, {
        resolution: VideoPresets.h720.resolution,
      })
      if (room !== current) return
      const camera = current.localParticipant.getTrackPublication(Track.Source.Camera)
      studentVideo.value = on ? (camera?.videoTrack?.mediaStreamTrack ?? null) : null
    } catch (error) {
      store.cameraOn = false
      studentVideo.value = null
      if (stopped || room !== current) return
      toast.add({
        title: 'Camera is off',
        description: cameraProblem(error),
        color: 'warning',
        icon: 'i-lucide-video-off',
      })
      await current.localParticipant.setCameraEnabled(false).catch(() => undefined)
    } finally {
      cameraBusy = false
    }
  }

  async function sendText(text: string) {
    if (!room) throw new Error('Not connected')
    await room.localParticipant.sendText(text, { topic: CHAT_TOPIC })
    store.pushSegment({
      id: `typed-${crypto.randomUUID()}`,
      speaker: 'student',
      text,
      final: true,
      mode: 'replace',
    })
  }

  async function resumeAudio() {
    if (!room) return
    await room.startAudio()
    store.audioBlocked = !room.canPlaybackAudio
  }

  function read(meter: Meter | null) {
    return meter ? Math.min(1, meter.calculateVolume() * LEVEL_GAIN) : 0
  }

  return {
    start,
    stop,
    setMuted,
    setCamera,
    sendText,
    resumeAudio,
    patientLevel: () => read(patientMeter),
    studentLevel: () => (store.muted ? 0 : read(studentMeter)),
    patientTrack,
    studentVideo,
  }
}
