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
    <PaperLines
      v-model="file.facts"
      label="What the patient knows"
      hint="One fact per line. The patient only shares these when asked."
      add-label="Add a fact"
      :error="error('facts')"
    />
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
</script>
