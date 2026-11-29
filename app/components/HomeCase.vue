<template>
  <dialog
    ref="dialog"
    class="home-case"
    aria-label="Avelios Patient Simulator 26 game case"
    @cancel.prevent="close"
    @close="hide"
  >
    <canvas v-if="shown" ref="canvas" class="case-canvas" aria-hidden="true" />

    <section class="sr-only">
      <h2>Key features</h2>
      <ul>
        <li v-for="feature in CASE_FEATURES" :key="feature">{{ feature }}</li>
      </ul>
      <h2>Credits</h2>
      <ul>
        <li v-for="name in CASE_CREDITS" :key="name">{{ name }}</li>
      </ul>
      <h2>System requirements</h2>
      <dl>
        <template v-for="requirement in CASE_REQUIREMENTS" :key="requirement.label">
          <dt>{{ requirement.label }}</dt>
          <dd>{{ requirement.value }}</dd>
        </template>
      </dl>
    </section>
  </dialog>
</template>

<script setup lang="ts">
import { CASE_CREDITS, CASE_FEATURES, CASE_REQUIREMENTS } from '~engine/config/gameCase'

const dialog = useTemplateRef<HTMLDialogElement>('dialog')
const canvas = useTemplateRef<HTMLCanvasElement>('canvas')
const shown = ref(false)
const { start, stop } = useGameCase(canvas, close)

async function open() {
  const modal = dialog.value
  if (!modal || modal.open) return
  shown.value = true
  modal.showModal()
  await nextTick()
  if (!(await start())) close()
}

function close() {
  dialog.value?.close()
}

function hide() {
  stop()
  shown.value = false
}

defineExpose({ open })
</script>

<style scoped>
:global(html:has(.home-case[open])) {
  overflow: hidden;
}

.home-case {
  position: fixed;
  inset: 0;
  width: 100%;
  height: 100%;
  max-width: none;
  max-height: none;
  margin: 0;
  padding: 0;
  border: 0;
  overflow: hidden;
  background: #fff;
}

.case-canvas {
  display: block;
  width: 100%;
  height: 100%;
  cursor: grab;
  touch-action: none;
}
</style>
