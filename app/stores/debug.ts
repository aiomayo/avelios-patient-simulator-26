import { EMPTY_DEBUG_STATE, applyDebugMessage, summarizeTurns } from '~engine/domain/debug'
import type { FrameShot } from '~engine/domain/framing'
import { DebugMessageSchema, type DebugMessage, type DebugState } from '~engine/schemas/debug'

const OPEN_KEY = 'vip:debug-open'

export interface DebugSession {
  room: string
  identity: string
  server: string
  simulated: boolean
}

export const useDebugStore = defineStore('debug', () => {
  const state = ref<DebugState>(EMPTY_DEBUG_STATE)
  const connection = ref('disconnected')
  const session = ref<DebugSession | null>(null)
  const open = ref(false)
  const frame = ref<FrameShot | null>(null)

  const summary = computed(() => summarizeTurns(state.value.turns))

  const snapshot = computed(() => ({
    pipeline: state.value.pipeline,
    runtime: state.value.runtime,
    session: session.value,
    connection: connection.value,
    summary: summary.value,
    turns: state.value.turns,
    errors: state.value.errors,
    persona: state.value.persona,
    moves: state.value.moves,
    idle: state.value.idle,
    frame: frame.value,
  }))

  function reset() {
    state.value = EMPTY_DEBUG_STATE
    connection.value = 'disconnected'
    session.value = null
    frame.value = null
  }

  function apply(message: DebugMessage) {
    state.value = applyDebugMessage(state.value, message)
  }

  function receive(raw: string) {
    let payload: unknown
    try {
      payload = JSON.parse(raw)
    } catch {
      return
    }
    const message = DebugMessageSchema.safeParse(payload)
    if (message.success) apply(message.data)
  }

  function hydrate() {
    try {
      open.value = localStorage.getItem(OPEN_KEY) === '1'
    } catch {
      open.value = false
    }
  }

  function setOpen(next: boolean) {
    open.value = next
    try {
      localStorage.setItem(OPEN_KEY, next ? '1' : '0')
    } catch {
      return
    }
  }

  return {
    state,
    connection,
    session,
    open,
    frame,
    summary,
    snapshot,
    reset,
    apply,
    receive,
    hydrate,
    setOpen,
  }
})
