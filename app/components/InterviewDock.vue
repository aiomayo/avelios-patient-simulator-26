<template>
  <div
    ref="dock"
    class="pointer-events-none fixed inset-x-0 bottom-6 z-30 flex flex-col items-center gap-3"
  >
    <p class="sr-only" role="status">{{ announcement }}</p>

    <Transition name="patient-file">
      <InterviewPatientFile
        v-if="fileOpen && !confirming"
        :patient="patient"
        :readings="readings"
        @close="closeFile"
      />
    </Transition>

    <button
      v-if="audioBlocked"
      type="button"
      class="glass focus-ring pointer-events-auto flex h-10 items-center gap-2 rounded-full px-4 text-sm font-medium"
      @click="emit('enableSound')"
    >
      <UIcon name="i-lucide-volume-2" class="size-4" />
      Enable sound
    </button>

    <div
      v-if="confirming"
      class="glass pointer-events-auto flex items-center gap-1 rounded-full p-2 pl-6"
      role="group"
      aria-label="End the consultation?"
      @keydown.esc="confirming = false"
    >
      <p class="pr-3 text-sm font-medium">End the consultation?</p>
      <button
        type="button"
        class="focus-ring h-12 rounded-full px-4 text-sm font-medium text-muted hover:text-highlighted"
        @click="confirming = false"
      >
        Keep talking
      </button>
      <button
        ref="confirm"
        type="button"
        class="button-ink focus-ring h-12 px-5"
        @click="emit('end')"
      >
        End and diagnose
      </button>
    </div>

    <InstrumentTray
      v-else-if="kitOpen"
      :readings="readings"
      :measuring="measuring"
      @measure="emit('measure', $event)"
      @close="kitOpen = false"
    />

    <div v-else class="glass pointer-events-auto flex items-center gap-1 rounded-full p-2">
      <UTooltip :text="muted ? 'Unmute' : 'Mute'" :kbds="['M']">
        <button
          ref="mic"
          type="button"
          class="mic focus-ring grid size-12 place-items-center rounded-full"
          :class="muted ? 'bg-inverted text-inverted' : 'text-student'"
          :aria-pressed="muted"
          :aria-label="muted ? 'Unmute microphone' : 'Mute microphone'"
          @click="emit('toggleMute')"
        >
          <UIcon :name="muted ? 'i-lucide-mic-off' : 'i-lucide-mic'" class="size-5" />
        </button>
      </UTooltip>

      <UTooltip :text="cameraHint" :kbds="['C']">
        <button
          type="button"
          class="kit focus-ring grid size-12 place-items-center rounded-full disabled:opacity-40"
          :class="cameraOn && 'text-student'"
          :aria-pressed="cameraOn"
          :aria-label="cameraOn ? 'Turn camera off' : 'Turn camera on'"
          :disabled="!cameraReady"
          @click="emit('toggleCamera')"
        >
          <UIcon :name="cameraOn ? 'i-lucide-video' : 'i-lucide-video-off'" class="size-5" />
        </button>
      </UTooltip>

      <p class="numeric min-w-16 px-3 text-center font-medium" aria-label="Elapsed time">
        {{ formatClock(elapsedMs) }}
      </p>

      <UTooltip text="Instruments" :kbds="['K']">
        <button
          ref="kit"
          type="button"
          class="kit focus-ring mr-1 grid size-12 place-items-center rounded-full disabled:opacity-40"
          :aria-label="kitLabel"
          :disabled="!live"
          @click="kitOpen = true"
        >
          <UIcon name="i-lucide-briefcase-medical" class="size-5" />
        </button>
      </UTooltip>

      <UTooltip text="Patient file">
        <button
          ref="fileTrigger"
          type="button"
          class="kit focus-ring mr-1 grid size-12 place-items-center rounded-full"
          :class="{ 'bg-wash text-patient': fileOpen }"
          aria-label="Patient file"
          aria-controls="interview-patient-file"
          :aria-expanded="fileOpen"
          @click="fileOpen = !fileOpen"
        >
          <UIcon name="i-lucide-clipboard-list" class="size-5" />
        </button>
      </UTooltip>

      <UTooltip text="End consultation" :kbds="['E']">
        <button type="button" class="button-ink focus-ring h-12 px-5" @click="emit('requestEnd')">
          End
        </button>
      </UTooltip>
    </div>
  </div>
</template>

<script setup lang="ts">
import { INSTRUMENTS } from '~engine/config/instruments'
import type { CaseSummary } from '~engine/schemas/case'
import type { InstrumentId, Reading } from '~engine/schemas/instrument'

const props = defineProps<{
  patient: CaseSummary
  readings: Reading[]
  measuring: InstrumentId | null
  muted: boolean
  cameraOn: boolean
  cameraAvailable: boolean
  live: boolean
  audioBlocked: boolean
  elapsedMs: number
  studentLevel: () => number
}>()

const emit = defineEmits<{
  toggleMute: []
  toggleCamera: []
  requestEnd: []
  end: []
  enableSound: []
  measure: [instrument: InstrumentId]
}>()

const confirming = defineModel<boolean>('confirming', { required: true })
const kitOpen = defineModel<boolean>('kitOpen', { required: true })

const dock = ref<HTMLElement | null>(null)
const kit = ref<HTMLElement | null>(null)
const mic = ref<HTMLElement | null>(null)
const confirm = ref<HTMLElement | null>(null)
const fileTrigger = useTemplateRef<HTMLButtonElement>('fileTrigger')
const fileOpen = ref(false)
useLevelVar(mic, props.studentLevel)

const cameraReady = computed(() => props.live && props.cameraAvailable)

const cameraHint = computed(() => {
  if (props.cameraOn) return 'Turn camera off'
  if (!props.live) return 'Camera, once the patient is ready'
  if (!props.cameraAvailable) return 'This patient cannot see you'
  return 'Show yourself'
})

const kitLabel = computed(() => {
  const taken = props.readings.length
  if (taken === 0) return 'Open instruments'
  return `Open instruments, ${taken} of ${INSTRUMENTS.length} measured`
})

const announcement = computed(() => {
  if (props.measuring) {
    const name = INSTRUMENTS.find((instrument) => instrument.id === props.measuring)?.name
    return `${name}: measuring`
  }
  const latest = props.readings.at(-1)
  return latest ? `${latest.label} ${latest.value} ${latest.unit}` : ''
})

function closeOnOutside(event: PointerEvent) {
  if (!kitOpen.value) return
  if (event.target instanceof Node && dock.value?.contains(event.target)) return
  kitOpen.value = false
}

async function closeFile() {
  fileOpen.value = false
  await nextTick()
  const target = fileTrigger.value ?? dock.value?.querySelector<HTMLButtonElement>('button')
  target?.focus({ preventScroll: true })
}

watch(confirming, async (open) => {
  if (!open) return
  fileOpen.value = false
  await nextTick()
  confirm.value?.focus()
})

watch(kitOpen, async (open) => {
  if (open) return
  const inside = dock.value?.contains(document.activeElement)
  await nextTick()
  if (inside && !confirming.value) kit.value?.focus()
})

watch(
  () => props.live,
  (live) => {
    if (!live) kitOpen.value = false
  },
)

onMounted(() => document.addEventListener('pointerdown', closeOnOutside))
onBeforeUnmount(() => document.removeEventListener('pointerdown', closeOnOutside))
</script>

<style scoped>
.mic {
  box-shadow: 0 0 0 calc(var(--level, 0) * 10px)
    color-mix(in oklab, var(--student) 22%, transparent);
}

.kit {
  transition: background-color 0.3s var(--ease-glide);
}

.kit:not(:disabled):hover {
  background: var(--wash);
}

.patient-file-enter-active,
.patient-file-leave-active {
  transition:
    transform 0.45s var(--ease-glide),
    opacity 0.25s ease-out;
}

.patient-file-leave-active {
  pointer-events: none;
}

.patient-file-enter-from,
.patient-file-leave-to {
  opacity: 0;
  transform: translateY(100%);
}

@media (prefers-reduced-motion: reduce) {
  .kit,
  .patient-file-enter-active,
  .patient-file-leave-active {
    transition: none;
  }
}
</style>
