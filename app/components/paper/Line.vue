<template>
  <div class="line">
    <label v-if="checkLabel" class="line-check" :title="checkLabel">
      <input v-model="checked" class="paper-mark" type="checkbox" :aria-label="checkLabel" />
    </label>
    <span v-else class="line-marker" aria-hidden="true" />
    <textarea
      ref="area"
      v-model="model"
      class="paper-blank"
      rows="1"
      autocomplete="off"
      :placeholder="placeholder"
      :aria-label="label"
      @keydown.enter.prevent="emit('enter')"
      @keydown.delete="erase"
    />
    <button
      type="button"
      class="line-remove"
      :aria-label="`Remove ${label}`"
      @click="emit('remove')"
    >
      <UIcon name="i-lucide-x" class="size-4" />
    </button>
  </div>
</template>

<script setup lang="ts">
withDefaults(defineProps<{ label: string; placeholder?: string; checkLabel?: string }>(), {
  placeholder: undefined,
  checkLabel: undefined,
})

const emit = defineEmits<{ remove: []; enter: []; erase: [] }>()

const model = defineModel<string>({ required: true })
const checked = defineModel<boolean>('checked')

const area = ref<HTMLTextAreaElement | null>(null)

useAutosize(area, () => model.value)

function erase(event: KeyboardEvent) {
  if (event.key !== 'Backspace' || model.value !== '') return
  event.preventDefault()
  emit('erase')
}
</script>

<style scoped>
.line {
  display: flex;
  align-items: flex-start;
  gap: 0.625rem;
}

.line-marker {
  flex: none;
  width: 0.625rem;
  height: 1px;
  margin-top: 1rem;
  background: var(--paper-line);
}

.line-check {
  display: grid;
  flex: none;
  place-items: center;
  width: 1.5rem;
  min-height: 2rem;
  cursor: pointer;
}

.paper-blank {
  flex: 1;
}

.line-remove {
  display: grid;
  flex: none;
  place-items: center;
  width: 2rem;
  height: 2rem;
  border-radius: 0.25rem;
  color: var(--paper-print);
  opacity: 0.55;
}

.line-remove:hover,
.line-remove:focus-visible {
  background: var(--paper-shade);
  color: var(--paper-red);
  opacity: 1;
}

.line-remove:focus-visible {
  outline: 2px solid var(--paper-ink);
  outline-offset: 1px;
}

@media (pointer: coarse) {
  .line-marker {
    margin-top: 1.25rem;
  }

  .line-check {
    width: 2.25rem;
    min-height: 2.5rem;
  }

  .line-remove {
    width: 2.5rem;
    height: 2.5rem;
    opacity: 0.8;
  }
}
</style>
