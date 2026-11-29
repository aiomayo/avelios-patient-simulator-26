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
      <h2>{{ CASE_HEADLINE.join(' ') }}</h2>
      <p>{{ CASE_BLURB }}</p>
      <ul>
        <li v-for="highlight in CASE_HIGHLIGHTS" :key="highlight">{{ highlight }}</li>
      </ul>
      <h2>How to play</h2>
      <ol>
        <li v-for="step in CASE_STEPS" :key="step">{{ step }}</li>
      </ol>
      <h2>Features</h2>
      <ul>
        <li v-for="feature in CASE_FEATURES" :key="feature">{{ feature }}</li>
      </ul>
      <h2>Controls</h2>
      <dl>
        <template v-for="control in CASE_CONTROLS" :key="control.key">
          <dt>{{ control.key }}</dt>
          <dd>{{ control.action }}</dd>
        </template>
      </dl>
      <h2>Credits</h2>
      <ul>
        <li v-for="credit in CASE_CREDITS" :key="credit">{{ credit }}</li>
      </ul>
      <h2>System requirements</h2>
      <dl>
        <template v-for="requirement in CASE_REQUIREMENTS" :key="requirement.label">
          <dt>{{ requirement.label }}</dt>
          <dd>{{ requirement.value }}</dd>
        </template>
      </dl>
      <p>{{ CASE_FINE_PRINT }}</p>
    </section>
  </dialog>
</template>

<script setup lang="ts">
import {
  CASE_BLURB,
  CASE_CONTROLS,
  CASE_CREDITS,
  CASE_FEATURES,
  CASE_FINE_PRINT,
  CASE_HEADLINE,
  CASE_HIGHLIGHTS,
  CASE_REQUIREMENTS,
  CASE_STEPS,
} from '~engine/config/gameCase'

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
