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
      label="What the patient knows"
      hint="Add a transparency from 0 (avoid) to 1 (may be shared proactively)."
      add-label="Add a fact"
      :error="error('facts')"
      @add="addFact"
    >
      <div v-for="(fact, index) in file.facts" :key="index" class="grid gap-2 py-2">
        <PaperLine
          :model-value="factText(fact)"
          :label="`What the patient knows, line ${index + 1}`"
          @update:model-value="setFactText(index, $event)"
          @remove="removeFact(index)"
          @erase="removeFact(index)"
          @enter="addFact(index + 1)"
        />
        <label class="grid grid-cols-[auto_3rem_1fr] items-center gap-3 px-10 text-sm">
          <span>Transparency</span>
          <output>{{ factTransparency(fact).toFixed(2) }}</output>
          <input
            type="range"
            min="0"
            max="1"
            step="0.05"
            :value="factTransparency(fact)"
            :aria-label="`Transparency for fact ${index + 1}`"
            @input="setFactTransparency(index, $event)"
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
import type { PatientCase } from '~engine/schemas/case'

const props = defineProps<{ issues: string[] }>()

const file = defineModel<PatientCase>({ required: true })

function error(path: string) {
  return fieldError(props.issues, path)
}

function factText(fact: { text: string; transparency: number }): string {
  return fact.text
}

function factTransparency(fact: { text: string; transparency: number }): number {
  return fact.transparency
}

function setFactText(index: number, text: string) {
  const fact = file.value.facts[index]
  const transparency = factTransparency(fact ?? { text: '', transparency: 0.5 })
  file.value.facts[index] = { text, transparency }
}

function setFactTransparency(index: number, event: Event) {
  const value = Number((event.target as HTMLInputElement).value)
  const fact = file.value.facts[index]
  file.value.facts[index] = {
    text: factText(fact ?? { text: '', transparency: 0.5 }),
    transparency: value,
  }
}

function addFact(index = file.value.facts.length) {
  file.value.facts.splice(index, 0, { text: '', transparency: 0.5 })
}

function removeFact(index: number) {
  file.value.facts.splice(index, 1)
}
</script>
