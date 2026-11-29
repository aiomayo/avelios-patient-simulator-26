<template>
  <div class="diagnosis">
    <h1 class="sr-only">Your diagnosis</h1>
    <div v-if="patient && wide" class="bust-column">
      <PatientBust class="bust" :avatar="patient.avatar" />
    </div>
    <ClipboardBoard v-if="patient" class="board">
      <ClipboardSheet sheet-key="diagnosis" :title="patient.name">
        <template #title>
          <span class="who">
            {{ patient.name }}
            <span class="who-meta">{{ patient.occupation }}, {{ patient.age }}</span>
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
          <MedicationPicker
            v-model="draft.medications"
            label="Treatment"
            hint="What you would give this patient now."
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

const WIDE_QUERY = '(min-width: 64rem)'

const store = useInterviewStore()
const formId = useId()
const wide = ref(false)
let wideQuery: MediaQueryList | null = null

function syncWide() {
  wide.value = wideQuery?.matches ?? false
}

const patient = computed(() => (store.phase === 'ended' ? store.patient : null))
const draft = reactive<DiagnosisAnswer>({
  diagnosis: '',
  differentials: [],
  medications: [],
  reasoning: '',
})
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
  wideQuery = window.matchMedia(WIDE_QUERY)
  wideQuery.addEventListener('change', syncWide)
  syncWide()
  if (!store.restore() || !store.patient) return await navigateTo('/')
  if (store.answer) {
    draft.diagnosis = store.answer.diagnosis
    draft.differentials = [...store.answer.differentials]
    draft.medications = [...(store.answer.medications ?? [])]
    draft.reasoning = store.answer.reasoning
  }
})

onBeforeUnmount(() => wideQuery?.removeEventListener('change', syncWide))

useHead({ title: 'Diagnosis' })
</script>

<style scoped>
.diagnosis {
  min-height: 100dvh;
  padding: 4.75rem 1rem 1rem;
  overflow: clip;
}

.who {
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

.bust-column {
  display: none;
}

@media (min-width: 64rem) {
  .diagnosis {
    --bust-w: min(78dvh, 52rem, 100vw - 50rem);
    display: flex;
    justify-content: center;
    gap: 1rem;
    padding-top: 4rem;
  }

  .bust-column {
    display: flex;
    flex: none;
    flex-direction: column;
    justify-content: flex-end;
    align-self: stretch;
    width: var(--bust-w);
    margin-bottom: -1rem;
  }

  .bust {
    position: sticky;
    bottom: 0;
    width: 100%;
    pointer-events: none;
  }

  .board {
    flex: none;
    margin: auto 0;
  }
}
</style>
