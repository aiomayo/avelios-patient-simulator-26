<template>
  <div class="voice-sample">
    <p :id="`${id}-label`" class="paper-label">Voice sample</p>
    <audio v-if="sample" :key="sample" class="player" controls preload="none" :src="source" />
    <div class="actions">
      <label class="paper-action pick" :class="{ busy }">
        <UIcon
          :name="busy ? 'i-lucide-loader-circle' : 'i-lucide-upload'"
          class="size-4"
          :class="{ 'animate-spin': busy }"
        />
        {{ busy ? 'Preparing' : sample ? 'Replace' : 'Upload' }}
        <input
          type="file"
          class="sr-only"
          name="voiceSample"
          accept="audio/*"
          :disabled="busy"
          :aria-labelledby="`${id}-label`"
          :aria-describedby="describedBy"
          :aria-invalid="shownError ? 'true' : undefined"
          @change="pick"
        />
      </label>
      <button v-if="sample && !busy" type="button" class="paper-action" @click="remove">
        <UIcon name="i-lucide-x" class="size-4" />
        Remove
      </button>
    </div>
    <p :id="`${id}-hint`" class="paper-hint">{{ hint }}</p>
    <p v-if="shownError" :id="`${id}-error`" class="paper-error">{{ shownError }}</p>
  </div>
</template>

<script setup lang="ts">
import { VOICE_SAMPLE } from '~engine/config/voiceSample'
import { encodeWav, prepareVoiceSample, voiceSampleFileProblem } from '~engine/domain/voiceSample'
import type { VoiceSampleUpload } from '~engine/schemas/case'

const props = defineProps<{ error?: string }>()

const sample = defineModel<string | undefined>({ required: true })

const id = useId()
const busy = ref(false)
const problem = ref('')

const shownError = computed(() => problem.value || props.error)
const source = computed(() => `/voice-samples/${sample.value}`)

const hint = computed(() =>
  sample.value
    ? 'The patient speaks with this voice.'
    : `Optional. ${VOICE_SAMPLE.minSeconds} to ${VOICE_SAMPLE.maxSeconds} seconds of one person speaking clearly. Without it the patient gets a standard voice for their sex.`,
)

const describedBy = computed(() =>
  [`${id}-hint`, shownError.value ? `${id}-error` : ''].filter(Boolean).join(' '),
)

function pick(event: Event) {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  input.value = ''
  if (file) upload(file)
}

function remove() {
  problem.value = ''
  sample.value = undefined
}

function failure(caught: unknown): string {
  const message = (caught as { data?: { message?: unknown } }).data?.message
  if (typeof message === 'string' && message) return message
  if (caught instanceof DOMException) return 'The browser cannot read this audio file.'
  return 'The upload failed. Try again.'
}

async function decode(file: File): Promise<Float32Array[]> {
  const context = new OfflineAudioContext(1, 1, VOICE_SAMPLE.sampleRate)
  const audio = await context.decodeAudioData(await file.arrayBuffer())
  return Array.from({ length: audio.numberOfChannels }, (_, channel) =>
    audio.getChannelData(channel),
  )
}

async function upload(file: File) {
  const local = voiceSampleFileProblem(file)
  if (local) {
    problem.value = local
    return
  }
  problem.value = ''
  busy.value = true
  try {
    const prepared = prepareVoiceSample(await decode(file), VOICE_SAMPLE.sampleRate)
    if (!prepared.ok) {
      problem.value = prepared.problem
      return
    }
    const uploaded = await $fetch<VoiceSampleUpload>('/api/voice-samples', {
      method: 'POST',
      body: encodeWav(prepared.samples, VOICE_SAMPLE.sampleRate),
      headers: { 'content-type': 'audio/wav' },
    })
    sample.value = uploaded.voiceSample
  } catch (caught) {
    problem.value = failure(caught)
  } finally {
    busy.value = false
  }
}
</script>

<style scoped>
.voice-sample {
  display: grid;
  align-content: start;
  gap: 0.375rem;
}

.player {
  width: 100%;
  max-width: 24rem;
  height: 2.25rem;
}

.actions {
  display: flex;
  flex-wrap: wrap;
  gap: 0.25rem 0.75rem;
}

.pick {
  cursor: pointer;
}

.pick:has(input:focus-visible) {
  outline: 2px solid var(--paper-ink);
  outline-offset: 1px;
}

.pick.busy {
  cursor: progress;
}
</style>
