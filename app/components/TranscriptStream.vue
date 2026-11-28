<template>
  <section class="flex min-h-0 flex-col" aria-label="Transcript">
    <div
      ref="scroller"
      class="focus-ring min-h-0 flex-1 overflow-y-auto px-2 py-6 [scrollbar-width:none] [mask-image:linear-gradient(to_bottom,transparent,#000_1.5rem,#000_calc(100%-1.5rem),transparent)]"
      role="log"
      aria-live="polite"
      tabindex="0"
      @scroll="track"
    >
      <div v-if="entries.length === 0" class="grid h-full place-items-center text-center">
        <slot name="empty" />
      </div>
      <TranscriptLines v-else :entries="entries" />
    </div>

    <slot name="footer" />
  </section>
</template>

<script setup lang="ts">
import type { TranscriptEntry } from '~engine/schemas/transcript'

const props = defineProps<{ entries: TranscriptEntry[] }>()

const PIN_THRESHOLD = 64

const scroller = ref<HTMLElement | null>(null)
let pinned = true

function track() {
  const el = scroller.value
  if (!el) return
  pinned = el.scrollHeight - el.scrollTop - el.clientHeight < PIN_THRESHOLD
}

function stick() {
  const el = scroller.value
  if (el && pinned) el.scrollTop = el.scrollHeight
}

watch(() => props.entries, stick, { flush: 'post' })

let resizing: ResizeObserver | null = null

onMounted(() => {
  if (!scroller.value) return
  resizing = new ResizeObserver(stick)
  resizing.observe(scroller.value)
})

onBeforeUnmount(() => resizing?.disconnect())
</script>
