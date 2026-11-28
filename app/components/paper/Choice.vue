<template>
  <fieldset class="choice" :class="{ wide }">
    <legend class="paper-label">{{ label }}</legend>
    <div class="choice-options">
      <label v-for="option in options" :key="option.value" class="choice-option">
        <input
          v-model="model"
          class="paper-mark"
          type="radio"
          :name="name ?? id"
          :value="option.value"
        />
        {{ option.label }}
      </label>
    </div>
  </fieldset>
</template>

<script setup lang="ts" generic="T extends string">
import type { PaperOption } from './Field.vue'

withDefaults(
  defineProps<{ label: string; options: PaperOption[]; name?: string; wide?: boolean }>(),
  { name: undefined },
)

const model = defineModel<T>({ required: true })

const id = useId()
</script>

<style scoped>
.choice {
  min-width: 0;
}

.choice.wide {
  grid-column: 1 / -1;
}

.choice-options {
  display: flex;
  flex-wrap: wrap;
  gap: 0 1.25rem;
}

.choice-option {
  display: inline-flex;
  align-items: center;
  gap: 0.5rem;
  min-height: 2rem;
  color: var(--paper-ink);
  font-size: 1rem;
  line-height: 1.5rem;
  cursor: pointer;
}

@media (pointer: coarse) {
  .choice-option {
    min-height: 2.5rem;
  }
}
</style>
