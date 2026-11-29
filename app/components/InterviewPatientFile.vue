<template>
  <aside
    id="interview-patient-file"
    class="patient-file pointer-events-none fixed inset-0 grid place-items-center"
    aria-label="Patient file"
    @keydown.esc.stop="emit('close')"
  >
    <ClipboardBoard static-position class="file-board pointer-events-auto">
      <ClipboardSheet scrollable :sheet-key="patient.id" :title="patient.name">
        <template #aside>
          <button
            ref="closeButton"
            type="button"
            class="paper-action focus-ring size-9 shrink-0 justify-center rounded-full p-0"
            aria-label="Close patient file"
            @click="emit('close')"
          >
            <UIcon name="i-lucide-x" class="size-4" />
          </button>
        </template>

        <div class="space-y-5 text-sm leading-relaxed sm:text-base">
          <dl class="grid grid-cols-2 gap-x-4 gap-y-2 sm:grid-cols-4">
            <div>
              <dt class="paper-label">Age</dt>
              <dd class="font-medium text-(--paper-ink)">{{ patient.age }}</dd>
            </div>
            <div>
              <dt class="paper-label">Sex</dt>
              <dd class="font-medium text-(--paper-ink) capitalize">{{ patient.sex }}</dd>
            </div>
            <div>
              <dt class="paper-label">Occupation</dt>
              <dd class="font-medium break-words text-(--paper-ink)">{{ patient.occupation }}</dd>
            </div>
            <div>
              <dt class="paper-label">Setting</dt>
              <dd class="font-medium break-words text-(--paper-ink)">{{ patient.setting }}</dd>
            </div>
          </dl>

          <dl v-if="admission" class="space-y-3 border-t border-(--paper-rule) pt-4">
            <div>
              <dt class="paper-label">Presenting complaint</dt>
              <dd class="font-medium break-words text-(--paper-ink)">{{ admission.complaint }}</dd>
            </div>
            <div>
              <dt class="paper-label">Triage note</dt>
              <dd class="break-words">{{ admission.triageNote }}</dd>
            </div>
          </dl>
          <div v-else-if="status === 'error'" class="border-t border-(--paper-rule) pt-3">
            <p role="status">Admission notes could not be loaded.</p>
            <button type="button" class="paper-action focus-ring mt-1" @click="refresh()">
              Try again
            </button>
          </div>
          <p v-else class="border-t border-(--paper-rule) pt-3" role="status">
            Loading admission notes…
          </p>

          <section v-if="admission?.background.length" class="border-t border-(--paper-rule) pt-3">
            <h3 class="paper-label">Background</h3>
            <ul class="mt-1 list-disc space-y-1 pl-5">
              <li
                v-for="(fact, index) in admission.background"
                :key="index"
                class="break-words whitespace-pre-line"
              >
                {{ fact }}
              </li>
            </ul>
          </section>

          <section v-if="readings.length" class="border-t border-(--paper-rule) pt-3">
            <h3 class="paper-label">Measured vitals</h3>
            <dl class="mt-1 grid grid-cols-2 gap-x-3 gap-y-1">
              <div
                v-for="reading in readings"
                :key="reading.instrument"
                class="flex flex-wrap gap-x-1"
              >
                <dt>{{ reading.label }}</dt>
                <dd class="numeric font-medium text-(--paper-ink)">
                  {{ reading.value }} {{ reading.unit }}
                </dd>
              </div>
            </dl>
          </section>
        </div>
      </ClipboardSheet>
    </ClipboardBoard>
  </aside>
</template>

<script setup lang="ts">
import type { CaseAdmission, CaseSummary } from '~engine/schemas/case'
import type { Reading } from '~engine/schemas/instrument'

const props = defineProps<{ patient: CaseSummary; readings: Reading[] }>()
const emit = defineEmits<{ close: [] }>()
const closeButton = useTemplateRef<HTMLButtonElement>('closeButton')

const {
  data: admission,
  status,
  refresh,
} = useLazyFetch<CaseAdmission>(
  () => `/api/cases/${encodeURIComponent(props.patient.id)}/admission`,
  { server: false },
)

onMounted(() => closeButton.value?.focus({ preventScroll: true }))
</script>

<style scoped>
.patient-file {
  --clipboard-board-width: min(100vw - 2rem, 44rem);
  --clipboard-sheet-max-height: max(9rem, 100dvh - 12rem - var(--clipboard-board-width) * 0.28);
  --clipboard-sheet-min-height: min(23rem, var(--clipboard-sheet-max-height));
}

.patient-file-leave-active .file-board {
  pointer-events: none;
}

@media (max-height: 36rem) {
  .patient-file {
    --clipboard-board-width: min(100vw - 2rem, 32rem, 82dvh);
    --clipboard-sheet-max-height: max(8rem, 100dvh - 9rem - var(--clipboard-board-width) * 0.28);
  }
}
</style>
