<template>
  <div
    v-if="store.phase === 'failed' && store.failure"
    class="grid min-h-dvh place-items-center px-5 pt-20 pb-6 sm:px-8 sm:pt-24 sm:pb-16"
  >
    <section class="glass w-full max-w-sm rounded-[2rem] p-7" role="alert">
      <h1 class="text-2xl font-semibold tracking-tight">
        {{ FAILURE_COPY[store.failure.kind].title }}
      </h1>
      <p v-if="FAILURE_COPY[store.failure.kind].hint" class="mt-2 text-sm text-muted">
        {{ FAILURE_COPY[store.failure.kind].hint }}
      </p>
      <div class="mt-6 flex items-center gap-5">
        <button type="button" class="button-ink focus-ring h-10 px-5" @click="retry">
          Try again
        </button>
        <button
          v-if="store.entries.length > 0"
          type="button"
          class="focus-ring text-sm font-medium text-muted hover:text-highlighted"
          @click="debrief"
        >
          Debrief
        </button>
      </div>
    </section>
  </div>

  <div
    v-else
    class="mx-auto flex h-dvh max-w-7xl flex-col gap-5 px-5 pt-24 pb-28 sm:px-8 lg:flex-row"
  >
    <PatientPresence
      class="presence-column shrink-0"
      :patient="patient"
      :readings="store.readings"
      :phase="store.phase"
      :patient-state="store.patientState"
      :patient-mood="store.patientMood"
      :patient-body="store.patientBody"
      :patient-moments="store.patientMoments"
      :patient-track="driver.patientTrack.value"
      :student-speaking="store.studentSpeaking && !store.muted"
      :patient-level="driver.patientLevel"
      :student-level="driver.studentLevel"
      :spotlight="spotlight"
      @frame="frame = $event"
    />
    <TranscriptStream class="min-h-0 min-w-0 flex-1" :entries="store.entries">
      <template #empty>
        <div class="max-w-sm">
          <p class="text-sm leading-relaxed text-muted">{{ emptyBody }}</p>
        </div>
      </template>
      <template #footer>
        <ChatComposer
          v-model="draft"
          :patient-name="firstName"
          :disabled="store.phase !== 'live'"
          @send="sendDraft"
        />
      </template>
    </TranscriptStream>

    <InterviewDock
      v-model:confirming="confirming"
      v-model:kit-open="kitOpen"
      :readings="store.readings"
      :measuring="store.measuring"
      :muted="store.muted"
      :live="store.phase === 'live'"
      :audio-blocked="store.audioBlocked"
      :elapsed-ms="elapsedMs"
      :student-level="driver.studentLevel"
      @toggle-mute="toggleMute"
      @enable-sound="driver.resumeAudio()"
      @measure="measure"
      @request-end="requestEnd"
      @end="debrief"
    />

    <template v-if="debugEnabled">
      <DebugPill />
      <Transition name="debug">
        <DebugPanel v-if="debug.open" />
      </Transition>
    </template>
  </div>
</template>

<script setup lang="ts">
import type { AvatarFrame } from '~engine/schemas/avatar'

const FAILURE_COPY: Record<InterviewFailureKind, { title: string; hint?: string }> = {
  'mic-denied': {
    title: 'Microphone blocked',
    hint: 'Allow it for this site in the address bar.',
  },
  'mic-missing': { title: 'No microphone found' },
  'not-configured': {
    title: 'Voice is not set up',
    hint: 'Add the LiveKit keys to .env and restart.',
  },
  connection: { title: 'Could not connect' },
  disconnected: { title: 'Connection lost' },
}

const SLOW_AFTER_MS = 15_000

const route = useRoute()
const store = useInterviewStore()
const toast = useToast()

const { data: cases } = await useFetch('/api/cases')
const found = cases.value?.find((entry) => entry.id === route.params.caseId)
if (!found) {
  throw createError({ statusCode: 404, statusMessage: 'Patient not found', fatal: true })
}
const patient = found
store.prepare(patient)

const debug = useDebugStore()
const debugEnabled = import.meta.dev || route.query.debug === '1'

const simulated = import.meta.dev && route.query.simulate === '1'
const driver = simulated
  ? useSimulatedInterview(typeof route.query.hold === 'string' ? route.query.hold : undefined)
  : useInterviewRoom()

const firstName = patient.name.split(' ')[0] ?? patient.name
const confirming = ref(false)
const kitOpen = ref(false)
const { measure } = useInstruments(patient.id)
const draft = ref('')
const frame = ref<AvatarFrame>('bust')
const spotlight = useSpotlight(frame)
let sending = false
const now = ref(Date.now())
const waitingSince = ref<number | null>(null)
let ticker: ReturnType<typeof setInterval> | undefined

const elapsedMs = computed(() => (store.startedAt === null ? 0 : now.value - store.startedAt))

const slow = computed(
  () => waitingSince.value !== null && now.value - waitingSince.value > SLOW_AFTER_MS,
)

const emptyBody = computed(() => {
  if (slow.value) return 'This is taking longer than usual. Check that the agent is running.'
  if (store.phase === 'live') return 'Introduce yourself and ask what brought them in.'
  return 'Everything you both say will appear here.'
})

watch(
  () => store.phase,
  (phase) => {
    waitingSince.value = phase === 'waiting' ? Date.now() : null
  },
)

function retry() {
  store.prepare(patient)
  void driver.start()
}

async function toggleMute() {
  if (store.phase !== 'live') return
  await driver.setMuted(!store.muted)
}

async function sendDraft() {
  const text = draft.value.trim()
  if (!text || sending || store.phase !== 'live') return
  sending = true
  try {
    await driver.sendText(text)
    draft.value = ''
  } catch {
    toast.add({
      title: 'Message not sent',
      description: 'Check the connection and try again.',
      color: 'error',
    })
  } finally {
    sending = false
  }
}

async function debrief() {
  confirming.value = false
  await driver.stop()
  store.finish()
  await navigateTo('/diagnosis')
}

async function requestEnd() {
  if (store.entries.length > 0) {
    confirming.value = true
    return
  }
  await driver.stop()
  await navigateTo('/')
}

defineShortcuts({
  m: () => {
    void toggleMute()
  },
  e: () => {
    if (store.phase === 'live') void requestEnd()
  },
  k: () => {
    if (store.phase === 'live' && !confirming.value) kitOpen.value = !kitOpen.value
  },
  d: () => {
    if (debugEnabled) debug.setOpen(!debug.open)
  },
})

onMounted(() => {
  if (debugEnabled) debug.hydrate()
  void driver.start()
  ticker = setInterval(() => {
    now.value = Date.now()
  }, 250)
})

onBeforeUnmount(() => {
  clearInterval(ticker)
  void driver.stop()
})

useHead({ title: patient.name })
</script>

<style scoped>
@media (min-width: 64rem) {
  .presence-column {
    flex-basis: 25rem;
    transition: flex-basis 0.7s var(--ease-glide);
  }

  .presence-column.spotlight {
    flex-basis: 60%;
  }
}

.debug-enter-active,
.debug-leave-active {
  transition:
    opacity 0.3s var(--ease-glide),
    transform 0.3s var(--ease-glide);
}

.debug-enter-from,
.debug-leave-to {
  opacity: 0;
  transform: translateX(1.5rem);
}

@media (prefers-reduced-motion: reduce) {
  .presence-column,
  .debug-enter-active,
  .debug-leave-active {
    transition: none;
  }
}
</style>
