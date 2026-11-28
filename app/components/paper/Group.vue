<template>
  <fieldset class="group" :data-invalid="error ? '' : undefined" :aria-describedby="describedBy">
    <legend class="paper-label" :class="{ heading }">
      {{ label }}
      <span v-if="optional" class="paper-optional">(optional)</span>
    </legend>
    <p v-if="hint" :id="`${id}-hint`" class="paper-hint">{{ hint }}</p>
    <slot />
    <button type="button" class="paper-action" @click="emit('add')">
      <UIcon name="i-lucide-plus" class="size-3.5" />
      {{ addLabel }}
    </button>
    <p v-if="error" :id="`${id}-error`" class="paper-error">{{ error }}</p>
  </fieldset>
</template>

<script setup lang="ts">
const props = withDefaults(
  defineProps<{
    label: string
    addLabel: string
    hint?: string
    error?: string
    optional?: boolean
    heading?: boolean
  }>(),
  { hint: undefined, error: undefined },
)

const emit = defineEmits<{ add: [] }>()

const id = useId()

const describedBy = computed(() => {
  const ids = [props.hint ? `${id}-hint` : '', props.error ? `${id}-error` : '']
  return ids.filter(Boolean).join(' ') || undefined
})
</script>

<style scoped>
.group {
  min-width: 0;
}

.paper-label.heading {
  color: var(--paper-ink);
  font-size: 0.9375rem;
  font-weight: 600;
}

.paper-action {
  margin-top: 0.125rem;
}
</style>
