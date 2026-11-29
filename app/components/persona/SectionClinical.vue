<template>
  <div class="grid gap-5">
    <p class="paper-hint">For teaching staff only. The student never sees this section.</p>

    <section class="vitals" aria-labelledby="vitals-title">
      <h3 id="vitals-title" class="paper-label">Vitals</h3>
      <div
        v-for="(vital, index) in file.vitals"
        :key="vital.instrument"
        class="vital"
        role="group"
        :aria-label="vital.label"
      >
        <p class="vital-name">
          <UIcon :name="INSTRUMENT_ICONS[vital.instrument]" class="size-4" />
          {{ vital.label }}
        </p>
        <PaperField
          v-model="vital.value"
          label="Reading"
          :name="`vitals.${index}.value`"
          plain
          :error="error(`vitals.${index}.value`)"
        />
        <PaperField v-model="vital.unit" label="Unit" :name="`vitals.${index}.unit`" plain />
        <PaperCheck
          v-model="vital.indicated"
          class="vital-check"
          label="Worth measuring"
          :name="`vitals.${index}.indicated`"
        />
        <PaperField
          v-model="vital.rationale"
          class="vital-why"
          label="Why it matters, or does not"
          type="area"
          :rows="1"
          :name="`vitals.${index}.rationale`"
          :error="error(`vitals.${index}.rationale`)"
        />
      </div>
    </section>

    <PaperField
      v-model="file.diagnosis"
      label="Diagnosis"
      type="area"
      :rows="1"
      name="diagnosis"
      hint="What is really going on."
      :error="error('diagnosis')"
    />
    <PaperLines
      v-model="file.differentials"
      label="Differentials"
      hint="What else it could be."
      add-label="Add a differential"
      optional
    />
    <PaperField
      v-model="file.teachingPoint"
      label="Teaching point"
      type="area"
      name="teachingPoint"
      hint="The one thing to take away."
      :error="error('teachingPoint')"
    />
    <MedicationPicker
      v-model="medicationIds"
      label="Treatment"
      hint="Medicines a good student gives, and tempting ones that would harm this patient."
      :max="MEDICATION_LIMITS.perCase"
      optional
    >
      <template #row="{ medication, index }">
        <div
          class="role"
          role="radiogroup"
          :aria-label="`${medication.name}: give or avoid`"
          :data-role="treatment[index]!.role"
        >
          <button
            v-for="option in ROLE_OPTIONS"
            :key="option.value"
            type="button"
            role="radio"
            class="role-option"
            :aria-checked="treatment[index]!.role === option.value"
            @click="writeTreatment(index, { role: option.value })"
          >
            <UIcon :name="option.icon" class="size-4" />
            {{ option.label }}
          </button>
        </div>
        <PaperField
          :model-value="treatment[index]!.rationale"
          :label="treatment[index]!.role === 'avoid' ? 'Why it would harm' : 'Why it helps'"
          type="area"
          :rows="1"
          :name="`medications.${index}.rationale`"
          :error="error(`medications.${index}.rationale`)"
          @update:model-value="writeTreatment(index, { rationale: $event })"
        />
      </template>
    </MedicationPicker>
  </div>
</template>

<script setup lang="ts">
import { MEDICATION_LIMITS, MEDICATION_ROLE_LABELS } from '~engine/config/medications'
import { isMedicationId } from '~engine/domain/medication'
import type { PatientCase } from '~engine/schemas/case'
import {
  type CaseMedication,
  MEDICATION_ROLES,
  type MedicationRole,
} from '~engine/schemas/medication'

const ROLE_ICONS: Record<MedicationRole, string> = {
  indicated: 'i-lucide-circle-check',
  avoid: 'i-lucide-triangle-alert',
}

const ROLE_OPTIONS = MEDICATION_ROLES.map((role) => ({
  value: role,
  label: MEDICATION_ROLE_LABELS[role],
  icon: ROLE_ICONS[role],
}))

const props = defineProps<{ issues: string[] }>()

const file = defineModel<PatientCase>({ required: true })

const treatment = computed(() => file.value.medications ?? [])

const medicationIds = computed({
  get: () => treatment.value.map(({ id }) => id),
  set: (ids: string[]) => {
    file.value.medications = ids.filter(isMedicationId).map(
      (id) =>
        treatment.value.find((entry) => entry.id === id) ?? {
          id,
          role: 'indicated',
          rationale: '',
        },
    )
  },
})

function writeTreatment(index: number, change: Partial<CaseMedication>) {
  file.value.medications = treatment.value.map((entry, at) =>
    at === index ? { ...entry, ...change } : entry,
  )
}

function error(path: string) {
  return fieldError(props.issues, path)
}
</script>

<style scoped>
.vital {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 5.5rem;
  align-items: start;
  gap: 0.75rem 1.25rem;
  padding-block: 1rem;
  border-bottom: 1px solid var(--paper-rule);
}

.vital:first-of-type {
  margin-top: 0.5rem;
  border-top: 1px solid var(--paper-rule);
}

.vital-name {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  color: var(--paper-ink);
  font-size: 0.9375rem;
  font-weight: 600;
  line-height: 1.5rem;
}

.vital-name,
.vital-check,
.vital-why {
  grid-column: 1 / -1;
}

@media (min-width: 40rem) {
  .vital {
    grid-template-columns: 5.5rem minmax(0, 1fr) 5.5rem auto;
  }

  .vital-name {
    grid-column: 1;
    padding-top: 1.5rem;
  }

  .vital-check {
    grid-column: auto;
    margin-top: 1.25rem;
  }

  .vital-why {
    grid-column: 2 / -1;
  }
}

.role {
  display: inline-flex;
  justify-self: start;
  gap: 0.125rem;
  padding: 0.1875rem;
  border-radius: 9999px;
  background: #fff;
  box-shadow: inset 0 0 0 1px var(--paper-rule);
}

.role-option {
  display: inline-flex;
  align-items: center;
  gap: 0.375rem;
  min-height: 2rem;
  padding-inline: 0.75rem 0.875rem;
  border-radius: 9999px;
  color: var(--paper-print);
  font-size: 0.8125rem;
  font-weight: 600;
  transition:
    background-color 0.2s var(--ease-glide),
    color 0.2s var(--ease-glide);
}

.role-option:hover {
  color: var(--paper-ink);
}

.role-option:focus-visible {
  outline: 2px solid var(--paper-ink);
  outline-offset: 1px;
}

.role-option[aria-checked='true'] {
  background: color-mix(in oklch, var(--role-tone) 14%, transparent);
  color: var(--role-tone);
}

.role[data-role='indicated'] {
  --role-tone: var(--patient);
}

.role[data-role='avoid'] {
  --role-tone: var(--student);
}

@media (pointer: coarse) {
  .role-option {
    min-height: 2.5rem;
  }
}

@media (min-width: 40rem) and (pointer: coarse) {
  .vital-name {
    padding-top: 1.75rem;
  }
}
</style>
