<template>
  <div class="picker">
    <div class="picker-head">
      <label class="paper-label" :for="id">
        {{ label }}
        <span v-if="optional" class="paper-optional">(optional)</span>
      </label>
      <span v-if="model.length" class="picker-count" aria-live="polite">
        {{ model.length }} of {{ max }}
      </span>
    </div>
    <p v-if="hint" :id="`${id}-hint`" class="paper-hint">{{ hint }}</p>

    <UInputMenu
      :id="id"
      v-model="picked"
      class="picker-menu"
      :items="items"
      value-key="id"
      multiple
      open-on-click
      open-on-focus
      reset-search-term-on-select
      variant="none"
      icon="i-lucide-search"
      trailing-icon="i-lucide-chevron-down"
      selected-icon="i-lucide-circle-check"
      :loading="status === 'pending'"
      :placeholder="full ? `All ${max} chosen` : placeholder"
      :filter-fields="['label', 'description']"
      :disabled="status === 'error'"
      :aria-describedby="hint ? `${id}-hint` : undefined"
      :content="{ sideOffset: 8, collisionPadding: 16 }"
      :ui="{
        root: 'w-full',
        base: 'picker-blank',
        tagsItem: 'hidden',
        tagsInput: 'min-w-0 placeholder:text-(--paper-print)',
        content:
          'glass-menu min-w-(--reka-combobox-trigger-width) max-h-[min(22rem,var(--reka-combobox-content-available-height,22rem))]',
        group: 'p-1.5',
        item: 'items-center gap-3 rounded-xl p-2 before:rounded-xl data-highlighted:not-data-disabled:before:bg-white/70 data-[state=checked]:before:bg-(--patient)/8',
        itemLabel: 'font-medium',
        itemDescription: 'text-xs',
        itemTrailingIcon: 'size-5 text-patient',
        empty: 'px-3 py-6 text-sm',
      }"
    >
      <template #item-leading="{ item }">
        <MedicationThumb :medication="item" size="md" />
      </template>
      <template #empty="{ searchTerm }">
        {{ searchTerm ? `No medicine matches “${searchTerm}”` : 'No medicines yet' }}
      </template>
      <template #content-bottom>
        <p class="picker-credit">Photos from Wikimedia Commons</p>
      </template>
    </UInputMenu>

    <p v-if="status === 'error'" class="paper-error" role="alert">
      The medicine list could not be loaded.
    </p>

    <TransitionGroup
      v-if="chosen.length && !$slots.row"
      tag="ul"
      name="picker-pop"
      class="picker-chips"
      :aria-label="`${label}, chosen`"
    >
      <li v-for="medication in chosen" :key="medication.id" class="picker-chip">
        <MedicationThumb :medication="medication" size="sm" round credit />
        <span class="picker-chip-name">{{ medication.name }}</span>
        <button
          type="button"
          class="picker-chip-remove"
          :aria-label="`Remove ${medication.name}`"
          @click="remove(medication.id)"
        >
          <UIcon name="i-lucide-x" class="size-3.5" />
        </button>
      </li>
    </TransitionGroup>

    <TransitionGroup
      v-else-if="chosen.length"
      tag="ul"
      name="picker-pop"
      class="picker-cards"
      :aria-label="`${label}, chosen`"
    >
      <li v-for="(medication, index) in chosen" :key="medication.id" class="picker-card">
        <div class="picker-card-head">
          <MedicationThumb :medication="medication" size="lg" credit />
          <div class="picker-card-text">
            <p class="picker-card-name">{{ medication.name }}</p>
            <p class="picker-card-meta">
              {{ medication.drugClass }} · {{ MEDICATION_FORM_LABELS[medication.form] }}
            </p>
          </div>
          <button
            type="button"
            class="picker-card-remove"
            :aria-label="`Remove ${medication.name}`"
            @click="remove(medication.id)"
          >
            <UIcon name="i-lucide-trash-2" class="size-4" />
          </button>
        </div>
        <slot name="row" :medication="medication" :index="index" />
      </li>
    </TransitionGroup>
  </div>
</template>

<script setup lang="ts">
import { MEDICATION_FORM_LABELS, MEDICATION_LIMITS } from '~engine/config/medications'
import type { Medication } from '~engine/schemas/medication'

const props = withDefaults(
  defineProps<{
    label: string
    hint?: string
    placeholder?: string
    optional?: boolean
    max?: number
  }>(),
  {
    hint: undefined,
    placeholder: 'Search by name or drug class',
    max: MEDICATION_LIMITS.picks,
  },
)

defineSlots<{ row?: (props: { medication: Medication; index: number }) => unknown }>()

const model = defineModel<string[]>({ required: true })

const id = useId()

const { data: catalogue, status } = useFetch<Medication[]>('/api/medications', {
  key: 'medications',
  default: () => [],
})

const full = computed(() => model.value.length >= props.max)

const items = computed(() =>
  catalogue.value.map((medication) => ({
    ...medication,
    label: medication.name,
    description: `${medication.drugClass} · ${MEDICATION_FORM_LABELS[medication.form]}`,
    disabled: full.value && !model.value.includes(medication.id),
  })),
)

const picked = computed({
  get: () => model.value,
  set: (ids: string[]) => {
    model.value = ids.slice(0, props.max)
  },
})

const chosen = computed(() =>
  model.value.flatMap((pickedId) => {
    const medication = catalogue.value.find((entry) => entry.id === pickedId)
    return medication ? [medication] : []
  }),
)

function remove(medicationId: string) {
  model.value = model.value.filter((entry) => entry !== medicationId)
}
</script>

<style scoped>
.picker {
  min-width: 0;
}

.picker-head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 1rem;
}

.picker-count {
  color: var(--paper-print);
  font-size: 0.75rem;
  font-variant-numeric: tabular-nums;
  line-height: 1.25rem;
}

.picker-menu :deep(.picker-blank) {
  width: 100%;
  min-height: 2rem;
  padding-block: 0.25rem;
  padding-inline: 1.75rem;
  border-radius: 0;
  background-color: transparent;
  box-shadow: inset 0 -1px 0 var(--paper-line);
  color: var(--paper-ink);
  font-size: 1rem;
  line-height: 1.5rem;
  transition:
    background-color 0.2s var(--ease-glide),
    box-shadow 0.2s var(--ease-glide);
}

.picker-menu :deep(.picker-blank:hover) {
  background-color: var(--paper-shade);
}

.picker-menu :deep(.picker-blank:focus-within) {
  background-color: var(--paper-shade);
  box-shadow: inset 0 -2px 0 var(--paper-ink);
}

.picker-menu :deep(input) {
  color: var(--paper-ink);
}

.picker-menu :deep([data-slot='leading']),
.picker-menu :deep([data-slot='trailing']) {
  padding-inline: 0.125rem;
  color: var(--paper-print);
}

.picker-credit {
  padding: 0.5rem 0.875rem 0.625rem;
  border-top: 1px solid var(--hairline);
  color: var(--ui-text-muted);
  font-size: 0.6875rem;
  line-height: 1rem;
}

.picker-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
  margin-top: 0.75rem;
}

.picker-chip {
  display: inline-flex;
  align-items: center;
  gap: 0.5rem;
  max-width: 100%;
  padding: 0.25rem 0.25rem 0.25rem 0.25rem;
  border-radius: 9999px;
  background: var(--paper-shade);
  box-shadow: inset 0 0 0 1px var(--paper-rule);
  color: var(--paper-ink);
  font-size: 0.875rem;
  font-weight: 500;
  line-height: 1.25rem;
}

.picker-chip-name {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.picker-chip-remove,
.picker-card-remove {
  display: grid;
  flex: none;
  place-items: center;
  border-radius: 9999px;
  color: var(--paper-print);
  transition:
    background-color 0.15s var(--ease-glide),
    color 0.15s var(--ease-glide);
}

.picker-chip-remove {
  width: 1.5rem;
  height: 1.5rem;
}

.picker-card-remove {
  width: 2rem;
  height: 2rem;
}

.picker-chip-remove:hover,
.picker-card-remove:hover {
  background: var(--paper-rule);
  color: var(--paper-ink);
}

.picker-chip-remove:focus-visible,
.picker-card-remove:focus-visible {
  outline: 2px solid var(--paper-ink);
  outline-offset: 1px;
}

.picker-cards {
  display: grid;
  gap: 0.75rem;
  margin-top: 0.875rem;
}

.picker-card {
  display: grid;
  gap: 0.75rem;
  padding: 0.75rem;
  border-radius: 0.875rem;
  background: var(--paper-shade);
  box-shadow: inset 0 0 0 1px var(--paper-rule);
}

.picker-card-head {
  display: flex;
  align-items: center;
  gap: 0.75rem;
}

.picker-card-text {
  flex: 1;
  min-width: 0;
}

.picker-card-name {
  color: var(--paper-ink);
  font-size: 0.9375rem;
  font-weight: 600;
  line-height: 1.375rem;
}

.picker-card-meta {
  overflow: hidden;
  color: var(--paper-print);
  font-size: 0.8125rem;
  line-height: 1.25rem;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.picker-pop-move,
.picker-pop-enter-active,
.picker-pop-leave-active {
  transition:
    opacity 0.22s var(--ease-glide),
    transform 0.22s var(--ease-glide);
}

.picker-pop-leave-active {
  position: absolute;
}

.picker-pop-enter-from,
.picker-pop-leave-to {
  opacity: 0;
  transform: scale(0.92);
}

@media (pointer: coarse) {
  .picker-menu :deep(.picker-blank) {
    min-height: 2.75rem;
    padding-block: 0.5rem;
  }

  .picker-chip-remove,
  .picker-card-remove {
    width: 2.25rem;
    height: 2.25rem;
  }
}

@media (prefers-reduced-motion: reduce) {
  .picker-menu :deep(.picker-blank),
  .picker-pop-move,
  .picker-pop-enter-active,
  .picker-pop-leave-active {
    transition: none;
  }
}
</style>
