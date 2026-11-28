<template>
  <div class="diagnosis">
    <h1 class="sr-only">Your diagnosis</h1>
    <ClipboardBoard v-if="patient">
      <ClipboardSheet sheet-key="diagnosis" :title="patient.name">
        <template #title>
          <span class="who">
            <PatientAvatar :name="patient.name" :avatar="patient.avatar" />
            <span class="who-text">
              {{ patient.name }}
              <span class="who-meta">{{ patient.occupation }}, {{ patient.age }}</span>
            </span>
          </span>
        </template>
        <form :id="formId" class="file" novalidate @submit.prevent="submit">
          <PaperField
            v-model="draft.diagnosis"
            label="Working diagnosis"
            type="area"
            :rows="1"
            name="diagnosis"
            :error="missing ? 'Write a diagnosis or skip.' : undefined"
          />
          <PaperLines
            v-model="draft.differentials"
            label="Differentials"
            add-label="Add a differential"
            optional
          />
          <PaperField
            v-model="draft.reasoning"
            label="Reasoning"
            type="area"
            :rows="2"
            name="reasoning"
            optional
          />
        </form>
        <div class="actions">
          <div class="actions-row">
            <button type="button" class="actions-quiet focus-ring" @click="skip">Skip</button>
            <button type="submit" class="button-ink actions-primary focus-ring" :form="formId">
              Submit
            </button>
          </div>
        </div>
      </ClipboardSheet>
    </ClipboardBoard>
  </div>
</template>

<script setup lang="ts">
import { tidyAnswer } from '~engine/domain/diagnosis'
import type { DiagnosisAnswer } from '~engine/schemas/diagnosis'

const store = useInterviewStore()
const formId = useId()

const patient = computed(() => (store.phase === 'ended' ? store.patient : null))
const draft = reactive<DiagnosisAnswer>({ diagnosis: '', differentials: [], reasoning: '' })
const tried = ref(false)
const missing = computed(() => tried.value && !draft.diagnosis.trim())

async function submit() {
  tried.value = true
  if (missing.value) {
    document.querySelector<HTMLElement>('[name="diagnosis"]')?.focus()
    return
  }
  store.submitAnswer(tidyAnswer(draft))
  await navigateTo('/debrief')
}

async function skip() {
  store.submitAnswer(null)
  await navigateTo('/debrief')
}

onMounted(async () => {
  if (!store.restore() || !store.patient) return await navigateTo('/')
  if (store.answer) {
    draft.diagnosis = store.answer.diagnosis
    draft.differentials = [...store.answer.differentials]
    draft.reasoning = store.answer.reasoning
  }
})

useHead({ title: 'Diagnosis' })
</script>

<style scoped>
.diagnosis {
  min-height: 100dvh;
  padding: 4.75rem 1rem 1rem;
  overflow: clip;
}

.who {
  display: flex;
  align-items: center;
  gap: 0.875rem;
}

.who-text {
  display: grid;
}

.who-meta {
  color: var(--paper-print);
  font-size: 0.8125rem;
  font-weight: 400;
  line-height: 1.25rem;
  letter-spacing: 0;
}

.file {
  display: grid;
  gap: 1.5rem;
}

.actions {
  margin-top: 1.5rem;
}

.actions-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: flex-end;
  gap: 0.5rem;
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

.actions-primary {
  height: 2.75rem;
  padding-inline: 1.5rem;
}

@media (min-width: 64rem) {
  .diagnosis {
    padding-top: 4rem;
  }
}
</style>
