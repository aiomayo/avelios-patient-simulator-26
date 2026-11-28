<template>
  <ol class="flex flex-col">
    <li
      v-for="(entry, index) in entries"
      :key="entry.id"
      class="flex max-w-[85%] flex-col sm:max-w-[75%]"
      :class="[
        entry.speaker === 'student' ? 'items-end self-end' : 'items-start self-start',
        startsTurn(index) ? 'mt-5 first:mt-0' : 'mt-1',
      ]"
    >
      <p v-if="startsTurn(index)" class="mb-1.5 flex items-baseline gap-2 px-1 text-xs">
        <span
          class="font-semibold"
          :class="entry.speaker === 'patient' ? 'text-patient' : 'text-student'"
        >
          {{ entry.speaker === 'patient' ? patientName : 'You' }}
        </span>
        <span class="numeric text-muted">{{ formatClock(entry.at) }}</span>
      </p>
      <p
        class="rounded-3xl px-4 py-2.5 text-[0.9375rem] leading-relaxed transition-opacity duration-200"
        :class="[
          entry.speaker === 'student'
            ? 'bg-inverted text-inverted'
            : 'bg-(--glass-fill-strong) shadow-[inset_0_0_0_1px_var(--glass-stroke),0_1px_2px_0_var(--glass-edge)]',
          { 'opacity-60': !entry.final },
        ]"
      >
        {{ entry.text }}
      </p>
    </li>
  </ol>
</template>

<script setup lang="ts">
import type { TranscriptEntry } from '~engine/schemas/transcript'

const props = defineProps<{ entries: TranscriptEntry[]; patientName: string }>()

function startsTurn(index: number): boolean {
  return index === 0 || props.entries[index - 1]?.speaker !== props.entries[index]?.speaker
}
</script>
