<template>
  <div class="field" :class="{ wide, short }">
    <label class="paper-label" :for="id">
      {{ label }}
      <span v-if="optional" class="paper-optional">(optional)</span>
    </label>
    <p v-if="hint" :id="`${id}-hint`" class="paper-hint">{{ hint }}</p>
    <select
      v-if="type === 'select'"
      :id="id"
      class="paper-blank"
      :name="name"
      :value="model"
      :aria-describedby="describedBy"
      @change="write"
    >
      <option
        v-for="option in options"
        :key="option.value"
        :value="option.value"
        :selected="option.value === model"
      >
        {{ option.label }}
      </option>
    </select>
    <textarea
      v-else-if="type === 'area'"
      :id="id"
      ref="area"
      class="paper-blank"
      :style="{ '--rows': rows }"
      :rows="rows"
      :name="name"
      :value="model"
      :placeholder="placeholder"
      autocomplete="off"
      :aria-invalid="error ? 'true' : undefined"
      :aria-describedby="describedBy"
      @input="write"
    />
    <div v-else class="field-entry">
      <input
        :id="id"
        class="paper-blank"
        :class="{ numeric: type === 'number' }"
        type="text"
        :inputmode="type === 'number' ? 'numeric' : undefined"
        :maxlength="type === 'number' ? 3 : undefined"
        :name="name"
        :value="shown"
        :placeholder="placeholder"
        autocomplete="off"
        :autocapitalize="plain ? 'off' : undefined"
        :spellcheck="plain ? 'false' : undefined"
        :aria-invalid="error ? 'true' : undefined"
        :aria-describedby="describedBy"
        @input="write"
      />
      <span v-if="suffix" :id="`${id}-suffix`" class="field-suffix">{{ suffix }}</span>
    </div>
    <p v-if="error" :id="`${id}-error`" class="paper-error">{{ error }}</p>
  </div>
</template>

<script setup lang="ts" generic="T extends string | number">
export interface PaperOption {
  value: string
  label: string
}

const props = withDefaults(
  defineProps<{
    label: string
    type?: 'text' | 'number' | 'area' | 'select'
    options?: PaperOption[]
    name?: string
    placeholder?: string
    hint?: string
    suffix?: string
    error?: string
    rows?: number
    optional?: boolean
    plain?: boolean
    wide?: boolean
    short?: boolean
  }>(),
  {
    type: 'text',
    options: () => [],
    name: undefined,
    placeholder: undefined,
    hint: undefined,
    suffix: undefined,
    error: undefined,
    rows: 2,
  },
)

const model = defineModel<T>({ required: true })

const id = useId()
const area = ref<HTMLTextAreaElement | null>(null)

useAutosize(area, () => model.value)

const shown = computed(() =>
  typeof model.value === 'number' && Number.isNaN(model.value) ? '' : model.value,
)

const describedBy = computed(() => {
  const ids = [
    props.suffix ? `${id}-suffix` : '',
    props.hint ? `${id}-hint` : '',
    props.error ? `${id}-error` : '',
  ]
  return ids.filter(Boolean).join(' ') || undefined
})

function write(event: Event) {
  const target = event.target as HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement
  if (props.type !== 'number') {
    model.value = target.value as T
    return
  }
  const digits = target.value.replace(/\D+/g, '')
  if (digits !== target.value) target.value = digits
  model.value = (digits === '' ? Number.NaN : Number(digits)) as T
}
</script>

<style scoped>
.field {
  min-width: 0;
}

.field.wide {
  grid-column: 1 / -1;
}

.field-entry {
  display: flex;
  align-items: baseline;
  gap: 0.5rem;
}

.field.short .paper-blank {
  max-width: 3.5rem;
}

.field-suffix {
  color: var(--paper-print);
  font-size: 0.9375rem;
  line-height: 1.5rem;
}
</style>
