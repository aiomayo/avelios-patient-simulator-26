<template>
  <div class="actions" @keydown.esc="cancel">
    <div v-if="confirming" class="actions-confirm" role="group" :aria-label="question">
      <p class="actions-question">{{ question }}</p>
      <div class="actions-row">
        <button ref="keep" type="button" class="actions-quiet focus-ring" @click="cancel">
          Keep
        </button>
        <button type="button" class="button-ink actions-danger focus-ring" @click="confirm">
          Discard
        </button>
      </div>
    </div>

    <div v-else class="actions-row">
      <button
        v-if="dirty && !fresh"
        type="button"
        class="actions-quiet focus-ring"
        @click="emit('revert')"
      >
        Revert
      </button>
      <button ref="discard" type="button" class="actions-quiet focus-ring" @click="ask">
        Discard
      </button>
      <button
        type="submit"
        class="button-ink actions-primary focus-ring"
        :form="form"
        :aria-disabled="!dirty || busy ? 'true' : undefined"
      >
        Save
      </button>
    </div>
  </div>
</template>

<script setup lang="ts">
const props = defineProps<{
  form: string
  name: string
  dirty: boolean
  fresh: boolean
  busy: boolean
}>()

const emit = defineEmits<{ revert: []; discard: [] }>()

const confirming = defineModel<boolean>('confirming', { required: true })

const keep = useTemplateRef<HTMLButtonElement>('keep')
const discard = useTemplateRef<HTMLButtonElement>('discard')

const question = computed(() => `Discard the file of ${props.name || 'this patient'}?`)

function ask() {
  if (props.fresh) emit('discard')
  else confirming.value = true
}

function cancel() {
  if (!confirming.value) return
  confirming.value = false
  nextTick(() => discard.value?.focus())
}

function confirm() {
  confirming.value = false
  emit('discard')
}

watch(confirming, (open) => {
  if (open) nextTick(() => keep.value?.focus())
})
</script>

<style scoped>
.actions {
  margin-top: 2.5rem;
  padding-top: 1.25rem;
  border-top: 1px solid var(--paper-rule);
}

.actions-row,
.actions-confirm {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: flex-end;
  gap: 0.5rem;
}

.actions-confirm {
  justify-content: space-between;
}

.actions-question {
  color: var(--paper-ink);
  font-size: 0.9375rem;
  font-weight: 500;
}

.actions-quiet {
  height: 2.75rem;
  padding-inline: 0.875rem;
  color: var(--paper-print);
  font-size: 0.875rem;
  font-weight: 500;
}

.actions-quiet:hover {
  color: var(--paper-ink);
}

.actions-primary,
.actions-danger {
  height: 2.75rem;
  padding-inline: 1.5rem;
}

.actions-primary[aria-disabled='true'] {
  opacity: 0.4;
  cursor: default;
}

.actions-primary[aria-disabled='true']:active {
  transform: none;
}

.actions-danger {
  background: var(--paper-red);
  color: #fff;
}
</style>
