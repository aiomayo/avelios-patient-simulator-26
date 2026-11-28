<template>
  <div class="portrait">
    <p :id="`${id}-label`" class="paper-label">Portrait</p>
    <label
      class="frame"
      :class="{ over, empty: !avatar.model, invalid: Boolean(shownError) }"
      @dragenter.prevent="over = true"
      @dragover.prevent
      @dragleave="leave"
      @drop.prevent="drop"
    >
      <PatientAvatar
        v-if="avatar.model"
        :key="avatar.model"
        :name="name || '?'"
        raw
        :avatar="avatar"
      />
      <span v-if="busy || !avatar.model" class="frame-note" :class="{ busy }">
        <UIcon
          :name="busy ? 'i-lucide-loader-circle' : 'i-lucide-upload'"
          class="size-5"
          :class="{ 'animate-spin': busy }"
        />
        {{ busy ? 'Uploading' : 'Upload' }}
      </span>
      <input
        type="file"
        class="sr-only"
        name="avatar.model"
        :accept="ACCEPT"
        :disabled="busy"
        :aria-labelledby="`${id}-label`"
        :aria-describedby="describedBy"
        :aria-invalid="shownError ? 'true' : undefined"
        @change="pick"
      />
    </label>
    <p :id="`${id}-hint`" class="paper-hint">{{ hint }}</p>
    <UModal
      v-if="avatar.model"
      v-model:open="previewing"
      :title="name || 'Patient'"
      description="Drag to turn, scroll to zoom."
      :ui="{ body: 'p-0 sm:p-0' }"
    >
      <button type="button" class="paper-action preview-open">
        <UIcon name="i-lucide-person-standing" class="size-4" />
        Preview
      </button>
      <template #body>
        <PersonaPreview :avatar="avatar" :sex="sex" />
      </template>
    </UModal>
    <p v-if="shownError" :id="`${id}-error`" class="paper-error">{{ shownError }}</p>
  </div>
</template>

<script setup lang="ts">
import { AVATAR_MODEL_EXTENSION, AVATAR_MODEL_MAX_MB } from '~engine/config/avatar'
import { avatarFileProblem } from '~engine/domain/avatarModel'
import type { Avatar, AvatarUpload } from '~engine/schemas/avatar'
import type { CaseSummary } from '~engine/schemas/case'

const ACCEPT = `${AVATAR_MODEL_EXTENSION},model/gltf-binary`

const props = defineProps<{ name: string; sex: CaseSummary['sex']; error?: string }>()

const avatar = defineModel<Avatar>({ required: true })

const id = useId()
const over = ref(false)
const busy = ref(false)
const problem = ref('')
const previewing = ref(false)

const shownError = computed(() => problem.value || props.error)

const hint = computed(() =>
  avatar.value.model
    ? 'Click or drop to replace'
    : `${AVATAR_MODEL_EXTENSION}, up to ${AVATAR_MODEL_MAX_MB} MB`,
)

const describedBy = computed(() =>
  [`${id}-hint`, shownError.value ? `${id}-error` : ''].filter(Boolean).join(' '),
)

function leave(event: DragEvent) {
  const target = event.currentTarget as HTMLElement
  if (!target.contains(event.relatedTarget as Node | null)) over.value = false
}

function drop(event: DragEvent) {
  over.value = false
  const file = event.dataTransfer?.files[0]
  if (file && !busy.value) upload(file)
}

function pick(event: Event) {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  input.value = ''
  if (file) upload(file)
}

function failure(caught: unknown): string {
  const message = (caught as { data?: { message?: unknown } }).data?.message
  return typeof message === 'string' && message ? message : 'The upload failed. Try again.'
}

async function upload(file: File) {
  const local = avatarFileProblem(file)
  if (local) {
    problem.value = local
    return
  }
  problem.value = ''
  busy.value = true
  try {
    const uploaded = await $fetch<AvatarUpload>('/api/avatars', {
      method: 'POST',
      body: file,
      headers: { 'content-type': 'model/gltf-binary' },
    })
    avatar.value = { ...avatar.value, ...uploaded }
  } catch (caught) {
    problem.value = failure(caught)
  } finally {
    busy.value = false
  }
}
</script>

<style scoped>
.portrait {
  display: grid;
  align-content: start;
  gap: 0.375rem;
}

.frame {
  position: relative;
  display: grid;
  aspect-ratio: 1;
  overflow: hidden;
  background: var(--paper-shade);
  cursor: pointer;
}

.frame.empty {
  box-shadow: inset 0 0 0 1px var(--paper-rule);
}

.frame:hover,
.frame.over {
  box-shadow: inset 0 0 0 1px var(--paper-line);
}

.frame.invalid {
  box-shadow: inset 0 0 0 2px var(--paper-red);
}

.frame:has(input:focus-visible) {
  outline: 2px solid var(--paper-ink);
  outline-offset: 2px;
}

.frame-note {
  position: absolute;
  inset: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 0.375rem;
  color: var(--paper-print);
  font-size: 0.8125rem;
  font-weight: 500;
}

.preview-open {
  justify-self: start;
}

.frame-note.busy {
  background: color-mix(in oklab, var(--paper) 72%, transparent);
}
</style>
