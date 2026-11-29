<template>
  <div class="admission">
    <div class="likeness">
      <PersonaPortrait
        v-model="file.avatar"
        :name="file.name"
        :sex="file.sex"
        :error="error('avatar.model')"
      />
      <PaperField
        v-model="file.avatar.mood"
        label="Mood"
        type="select"
        name="avatar.mood"
        :options="MOOD_OPTIONS"
      />
    </div>

    <div class="blanks">
      <PaperField v-model="file.name" label="Name" name="name" wide :error="error('name')" />
      <PaperField
        v-model="file.age"
        label="Age"
        type="number"
        name="age"
        suffix="years"
        short
        :error="error('age')"
      />
      <PaperChoice v-model="file.sex" label="Sex" name="sex" :options="SEX_OPTIONS" />
      <PaperField
        v-model="file.occupation"
        label="Occupation"
        name="occupation"
        placeholder="e.g. Bus driver"
        wide
        :error="error('occupation')"
      />
      <PaperField
        v-model="file.setting"
        label="Setting"
        name="setting"
        placeholder="e.g. Emergency department"
        wide
        :error="error('setting')"
      />
      <PaperChoice
        v-model="file.difficulty"
        label="Difficulty"
        name="difficulty"
        :options="DIFFICULTY_OPTIONS"
        wide
      />
      <PaperField
        v-model="file.minutes"
        label="Time limit"
        type="number"
        name="minutes"
        suffix="minutes"
        short
        :error="error('minutes')"
      />
      <PaperField
        v-model="file.voice"
        label="Voice"
        name="voice"
        placeholder="e.g. am_michael"
        plain
        :error="error('voice')"
      />
    </div>

    <div class="story">
      <PaperField
        v-model="file.complaint"
        label="Presenting complaint"
        name="complaint"
        placeholder="e.g. Chest pain"
        :error="error('complaint')"
      />
      <PaperField
        v-model="file.quote"
        label="In the patient's words"
        type="area"
        name="quote"
        hint="Their answer to an open question such as “What brings you in?”"
        :error="error('quote')"
      />
      <PaperField
        v-model="file.triageNote"
        label="Triage note"
        type="area"
        name="triageNote"
        hint="What the nurse wrote down at the door."
        :error="error('triageNote')"
      />
      <PaperField
        :model-value="file.chartHistory ?? ''"
        label="Known history"
        type="area"
        name="chartHistory"
        hint="Medical history already documented for the student to read during the interview."
        :error="error('chartHistory')"
        optional
        @update:model-value="file.chartHistory = $event"
      />
    </div>
  </div>
</template>

<script setup lang="ts">
import { AVATAR_MOODS } from '~engine/schemas/avatar'
import type { PatientCase } from '~engine/schemas/case'
import type { PaperOption } from '~/components/paper/Field.vue'

const MOOD_OPTIONS: PaperOption[] = AVATAR_MOODS.map((mood) => ({
  value: mood,
  label: capitalised(mood),
}))

const SEX_OPTIONS: PaperOption[] = [
  { value: 'female', label: 'Female' },
  { value: 'male', label: 'Male' },
]

const DIFFICULTY_OPTIONS: PaperOption[] = [
  { value: 'foundation', label: 'Foundation' },
  { value: 'intermediate', label: 'Intermediate' },
  { value: 'advanced', label: 'Advanced' },
]

const props = defineProps<{ issues: string[] }>()

const file = defineModel<PatientCase>({ required: true })

function error(path: string) {
  return fieldError(props.issues, path)
}
</script>

<style scoped>
.admission {
  display: grid;
  gap: 1.5rem 2rem;
}

.likeness {
  display: grid;
  grid-template-columns: 7.5rem minmax(0, 1fr);
  align-items: start;
  gap: 1rem 1.25rem;
}

.blanks {
  display: grid;
  grid-template-columns: minmax(0, 2fr) minmax(0, 3fr);
  align-content: start;
  gap: 1.125rem 1.25rem;
}

.story {
  display: grid;
  gap: 1.125rem;
}

@media (min-width: 40rem) {
  .admission {
    grid-template-columns: 9.5rem minmax(0, 1fr);
  }

  .likeness {
    grid-template-columns: minmax(0, 1fr);
  }

  .story {
    grid-column: 1 / -1;
  }
}
</style>
