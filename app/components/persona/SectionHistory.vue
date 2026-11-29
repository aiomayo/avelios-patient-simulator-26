<template>
  <div class="grid gap-5">
    <PaperField
      v-model="file.greeting"
      label="First words"
      type="area"
      name="greeting"
      hint="Spoken by the patient as the interview starts."
      :error="error('greeting')"
    />
    <PaperField
      v-model="file.manner"
      label="Manner"
      type="area"
      name="manner"
      hint="How they speak and behave."
      :error="error('manner')"
    />
    <PaperGroup
      ref="facts"
      label="What the patient knows"
      hint="Transparency runs from 0 (avoids it even when asked) to 1 (brings it up unprompted). Anything in between is shared only when asked."
      add-label="Add a fact"
      :error="error('facts')"
      @add="addFact(file.facts.length)"
    >
      <div v-for="(fact, index) in file.facts" :key="index" class="grid gap-2 py-2">
        <PaperLine
          v-model="fact.text"
          :label="`What the patient knows, line ${index + 1}`"
          @remove="removeFact(index)"
          @erase="removeFact(index)"
          @enter="addFact(index + 1)"
        />
        <label class="grid grid-cols-[auto_3rem_1fr] items-center gap-3 px-10 text-sm">
          <span>Transparency</span>
          <output>{{ fact.transparency.toFixed(2) }}</output>
          <input
            v-model.number="fact.transparency"
            type="range"
            :min="UNIT_RANGE.min"
            :max="UNIT_RANGE.max"
            :step="FACT_TRANSPARENCY.step"
            :aria-label="`Transparency for fact ${index + 1}`"
          />
        </label>
      </div>
    </PaperGroup>
    <PaperField
      v-model="file.concern"
      label="What worries them"
      type="area"
      name="concern"
      hint="The thing they are afraid to ask."
      :error="error('concern')"
    />
    <PaperLines
      :model-value="file.vocabulary ?? []"
      label="Tricky words"
      hint="Drug names and other terms the speech recogniser should expect."
      placeholder="e.g. amlodipine"
      add-label="Add a word"
      optional
      @update:model-value="file.vocabulary = $event"
    />
  </div>
</template>

<script setup lang="ts">
import type { ComponentPublicInstance } from 'vue'
import { FACT_TRANSPARENCY } from '~engine/config/cases'
import { UNIT_RANGE } from '~engine/config/defaults'
import { blankFact } from '~engine/domain/fact'
import type { PatientCase } from '~engine/schemas/case'

const props = defineProps<{ issues: string[] }>()

const file = defineModel<PatientCase>({ required: true })

const facts = useTemplateRef<ComponentPublicInstance>('facts')

function error(path: string) {
  return fieldError(props.issues, path)
}

async function focusFact(index: number) {
  await nextTick()
  const root = facts.value?.$el as HTMLElement | undefined
  const target = root?.querySelectorAll('textarea')[index] ?? root?.querySelector('.paper-action')
  if (target instanceof HTMLElement) target.focus()
}

function addFact(index: number) {
  file.value.facts.splice(index, 0, blankFact())
  focusFact(index)
}

function removeFact(index: number) {
  file.value.facts.splice(index, 1)
  focusFact(Math.max(index - 1, 0))
}
</script>
