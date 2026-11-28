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

@media (min-width: 40rem) and (pointer: coarse) {
  .vital-name {
    padding-top: 1.75rem;
  }
}
</style>
