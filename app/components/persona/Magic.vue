<template>
  <UPopover v-model:open="open" :content="{ align, sideOffset: 8, collisionPadding: 16 }">
    <button
      type="button"
      class="magic-trigger focus-ring"
      :class="{ working: busy }"
      :aria-label="label"
      :title="label"
    >
      <UIcon
        :name="busy ? 'i-lucide-loader-circle' : 'i-lucide-sparkles'"
        class="size-4"
        :class="{ 'animate-spin': busy }"
      />
    </button>

    <template #content>
      <form class="magic" :aria-busy="busy" @submit.prevent="submit">
        <label :for="fieldId" class="magic-title">{{ label }}</label>
        <textarea
          :id="fieldId"
          ref="area"
          v-model="text"
          class="magic-input"
          rows="3"
          :placeholder="placeholder"
          :maxlength="PERSONA_GENERATION.maxInstructionLength"
          :readonly="busy"
          @keydown.meta.enter.prevent="submit"
          @keydown.ctrl.enter.prevent="submit"
        />
        <ul v-if="examples.length > 0" class="magic-examples" aria-label="Examples">
          <li v-for="example in examples" :key="example">
            <button
              type="button"
              class="magic-example focus-ring"
              :disabled="busy"
              @click="pick(example)"
            >
              {{ example }}
            </button>
          </li>
        </ul>
        <p v-if="error" class="magic-error" role="alert">{{ error }}</p>
        <div class="magic-row">
          <button
            type="submit"
            class="button-ink focus-ring h-10 px-4"
            :aria-disabled="busy || !text.trim()"
          >
            <UIcon v-if="busy" name="i-lucide-loader-circle" class="size-4 animate-spin" />
            {{ busy ? 'Writing…' : action }}
          </button>
        </div>
      </form>
    </template>
  </UPopover>
</template>

<script setup lang="ts">
import { PERSONA_GENERATION } from '~engine/config/personaDraft'

const props = withDefaults(
  defineProps<{
    label: string
    action: string
    placeholder: string
    examples: readonly string[]
    run: (instruction: string) => Promise<string | undefined>
    align?: 'start' | 'center' | 'end'
  }>(),
  { align: 'start' },
)

const open = ref(false)
const text = ref('')
const busy = ref(false)
const error = ref('')
const fieldId = useId()
const area = useTemplateRef<HTMLTextAreaElement>('area')

useAutosize(area, () => text.value)

function pick(example: string) {
  text.value = example
  area.value?.focus()
}

async function submit() {
  const instruction = text.value.trim()
  if (!instruction || busy.value) return
  busy.value = true
  error.value = ''
  try {
    const failure = await props.run(instruction)
    if (failure) error.value = failure
    else {
      text.value = ''
      open.value = false
    }
  } finally {
    busy.value = false
  }
}
</script>

<style scoped>
.magic-trigger {
  display: inline-grid;
  flex: none;
  place-items: center;
  width: 2.25rem;
  height: 2.25rem;
  border-radius: 9999px;
  color: var(--magic-ink, var(--ui-text-muted));
  transition:
    background-color 0.2s var(--ease-glide),
    color 0.2s var(--ease-glide);
}

.magic-trigger:hover,
.magic-trigger[aria-expanded='true'],
.magic-trigger.working {
  background: var(--magic-wash, var(--ui-bg-elevated));
  color: var(--magic-ink-strong, var(--ui-text-highlighted));
}

.magic {
  display: grid;
  gap: 0.75rem;
  width: min(24rem, calc(100vw - 2rem));
  padding: 1rem;
}

.magic-title {
  color: var(--ui-text-highlighted);
  font-size: 0.875rem;
  font-weight: 600;
}

.magic-input {
  field-sizing: content;
  min-height: 5.5rem;
  max-height: 16rem;
  padding: 0.625rem 0.75rem;
  border-radius: 0.5rem;
  background: var(--ui-bg);
  box-shadow: inset 0 0 0 1px var(--ui-border-accented);
  color: var(--ui-text-highlighted);
  font-size: 0.9375rem;
  line-height: 1.5rem;
  resize: none;
}

.magic-input:focus-visible {
  outline: 2px solid var(--patient);
  outline-offset: 1px;
}

.magic-input[readonly] {
  opacity: 0.6;
}

.magic-examples {
  display: flex;
  flex-wrap: wrap;
  gap: 0.375rem;
}

.magic-example {
  min-height: 2rem;
  padding: 0.25rem 0.75rem;
  border-radius: 9999px;
  background: var(--ui-bg-elevated);
  color: var(--ui-text-muted);
  font-size: 0.8125rem;
  text-align: left;
}

.magic-example:hover:not(:disabled) {
  color: var(--ui-text-highlighted);
}

.magic-example:disabled {
  opacity: 0.5;
}

.magic-error {
  color: var(--ui-error);
  font-size: 0.8125rem;
  line-height: 1.25rem;
}

.magic-row {
  display: flex;
  justify-content: flex-end;
}

.magic-row [aria-disabled='true'] {
  opacity: 0.4;
  cursor: default;
}

@media (pointer: coarse) {
  .magic-trigger {
    width: 2.75rem;
    height: 2.75rem;
  }

  .magic-example {
    min-height: 2.75rem;
  }
}

@media (prefers-reduced-motion: reduce) {
  .magic-trigger {
    transition: none;
  }
}
</style>
