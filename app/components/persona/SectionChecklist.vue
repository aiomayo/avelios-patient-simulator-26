<template>
  <div ref="root" class="grid gap-5" :data-invalid="error ? '' : undefined">
    <div>
      <p class="paper-hint">What a good interview covers. The debrief ticks these off.</p>
      <p v-if="error" class="paper-error">{{ error }}</p>
    </div>
    <PaperGroup
      v-for="category in CHECKLIST_CATEGORIES"
      :key="category"
      :data-category="category"
      :label="CHECKLIST_CATEGORY_LABELS[category]"
      :hint="
        category === 'background'
          ? 'Check an item to show it in the interview patient file.'
          : undefined
      "
      add-label="Add an item"
      heading
      @add="add(category)"
    >
      <template v-for="(item, index) in file.checklist" :key="item.id">
        <PaperLine
          v-if="item.category === category"
          v-model="item.label"
          :label="`${CHECKLIST_CATEGORY_LABELS[category]} item`"
          :checked="item.showInInterview"
          :check-label="
            category === 'background'
              ? `Show ${item.label.trim() || 'this item'} in interview`
              : undefined
          "
          @update:checked="item.showInInterview = $event || undefined"
          @remove="remove(index, category)"
          @erase="remove(index, category)"
          @enter="add(category)"
        />
      </template>
    </PaperGroup>
  </div>
</template>

<script setup lang="ts">
import { CHECKLIST_CATEGORY_LABELS } from '~engine/config/cases'
import { uniqueSlug } from '~engine/domain/persona'
import {
  CHECKLIST_CATEGORIES,
  type ChecklistCategory,
  type PatientCase,
} from '~engine/schemas/case'

const props = defineProps<{ issues: string[] }>()

const file = defineModel<PatientCase>({ required: true })

const root = useTemplateRef<HTMLElement>('root')

const error = computed(() => fieldError(props.issues, 'checklist'))

async function focus(category: ChecklistCategory, position: number) {
  await nextTick()
  const group = root.value?.querySelector(`[data-category="${category}"]`)
  const rows = group?.querySelectorAll('textarea')
  const target =
    rows?.[Math.min(position, rows.length - 1)] ?? group?.querySelector('.paper-action')
  if (target instanceof HTMLElement) target.focus()
}

function add(category: ChecklistCategory) {
  const taken = file.value.checklist.map((item) => item.id)
  file.value.checklist.push({ id: uniqueSlug('item', taken, 'item'), category, label: '' })
  focus(category, Number.POSITIVE_INFINITY)
}

function remove(index: number, category: ChecklistCategory) {
  const before = file.value.checklist.slice(0, index).filter((item) => item.category === category)
  file.value.checklist.splice(index, 1)
  focus(category, Math.max(before.length - 1, 0))
}
</script>
