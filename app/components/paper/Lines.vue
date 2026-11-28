<template>
  <PaperGroup
    ref="group"
    :label="label"
    :add-label="addLabel"
    :hint="hint"
    :error="error"
    :optional="optional"
    @add="add(model.length)"
  >
    <PaperLine
      v-for="(line, index) in model"
      :key="index"
      :model-value="line"
      :label="`${label}, line ${index + 1}`"
      :placeholder="placeholder"
      @update:model-value="write(index, $event)"
      @remove="remove(index)"
      @erase="remove(index)"
      @enter="add(index + 1)"
    />
  </PaperGroup>
</template>

<script setup lang="ts">
import type { ComponentPublicInstance } from 'vue'

withDefaults(
  defineProps<{
    label: string
    addLabel: string
    placeholder?: string
    hint?: string
    error?: string
    optional?: boolean
  }>(),
  { placeholder: undefined, hint: undefined, error: undefined },
)

const model = defineModel<string[]>({ required: true })

const group = useTemplateRef<ComponentPublicInstance>('group')

async function focus(index: number) {
  await nextTick()
  const root = group.value?.$el as HTMLElement | undefined
  const target = root?.querySelectorAll('textarea')[index] ?? root?.querySelector('.paper-action')
  if (target instanceof HTMLElement) target.focus()
}

function write(index: number, value: string) {
  model.value = model.value.map((line, at) => (at === index ? value : line))
}

function remove(index: number) {
  model.value = model.value.filter((_, at) => at !== index)
  focus(Math.max(index - 1, 0))
}

function add(index: number) {
  model.value = [...model.value.slice(0, index), '', ...model.value.slice(index)]
  focus(index)
}
</script>
