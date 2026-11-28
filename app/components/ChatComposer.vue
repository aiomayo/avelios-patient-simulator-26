<template>
  <form
    class="flex items-center gap-3 px-2 pt-2"
    aria-label="Type a message"
    @submit.prevent="emit('send')"
  >
    <label :for="id" class="sr-only">Message to {{ patientName }}</label>
    <input
      :id="id"
      v-model="draft"
      type="text"
      autocomplete="off"
      enterkeyhint="send"
      :maxlength="MAX_LENGTH"
      :disabled="disabled"
      :placeholder="`Or type to ${patientName}`"
      class="glass field h-11 min-w-0 flex-1 rounded-full px-5 text-[0.9375rem] placeholder:text-muted disabled:opacity-50"
    />
    <button
      type="submit"
      class="button-ink focus-ring size-11 shrink-0 justify-center disabled:opacity-30"
      :disabled="disabled || draft.trim().length === 0"
      aria-label="Send message"
    >
      <UIcon name="i-lucide-arrow-up" class="size-4" />
    </button>
  </form>
</template>

<script setup lang="ts">
const MAX_LENGTH = 500

defineProps<{ patientName: string; disabled: boolean }>()
const emit = defineEmits<{ send: [] }>()
const draft = defineModel<string>({ required: true })

const id = useId()
</script>
