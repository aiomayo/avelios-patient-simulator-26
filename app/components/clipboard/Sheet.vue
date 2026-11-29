<template>
  <div ref="pile" class="sheet-pile">
    <Transition :name="motion" @before-leave="lift" @enter="land">
      <article :key="sheetKey" class="sheet" :class="{ 'sheet-scrollable': scrollable }">
        <header class="sheet-head">
          <h2 class="sheet-title">
            <slot name="title">{{ title }}</slot>
          </h2>
          <slot name="aside" />
        </header>
        <div class="sheet-body" :tabindex="scrollable ? 0 : undefined">
          <slot />
        </div>
      </article>
    </Transition>
  </div>
</template>

<script setup lang="ts">
export type SheetMotion = 'slide-left' | 'slide-right' | 'tear'

withDefaults(
  defineProps<{
    sheetKey: string
    title: string
    motion?: SheetMotion
    scrollable?: boolean
  }>(),
  { motion: 'slide-left' },
)

const SETTLE_MS = 480

const pile = useTemplateRef<HTMLElement>('pile')

let lifted = 0

function measure(el: Element) {
  return (el as HTMLElement).offsetHeight
}

function lift(el: Element) {
  lifted = measure(el)
  el.toggleAttribute('inert', true)
}

function land(el: Element) {
  const height = measure(el)
  if (lifted <= height || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
  pile.value?.animate(
    { height: [`${lifted}px`, `${height}px`] },
    { duration: SETTLE_MS, easing: 'cubic-bezier(0.5, 0, 0.3, 1)' },
  )
}
</script>

<style scoped>
.sheet {
  position: relative;
  display: flex;
  flex-direction: column;
  min-height: 34rem;
  padding: calc(var(--clip-cover, 0px) + 1rem) 1rem 1.5rem;
  background: var(--paper);
  box-shadow:
    0 1px 1px rgb(46 26 10 / 0.3),
    0 10px 18px -12px rgb(46 26 10 / 0.55);
  color: var(--paper-print);
}

.sheet-pile {
  position: relative;
}

.sheet-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
  min-height: 2.5rem;
  padding-bottom: 0.875rem;
  border-bottom: 1px solid var(--paper-rule);
}

.sheet-title {
  min-width: 0;
  overflow-wrap: anywhere;
  color: var(--paper-ink);
  font-size: 1.25rem;
  font-weight: 600;
  line-height: 1.75rem;
  letter-spacing: -0.01em;
}

.sheet-body {
  flex: 1;
  padding-top: 1.5rem;
}

@media (min-width: 40rem) {
  .sheet {
    padding: calc(var(--clip-cover, 0px) + 1.25rem) 2rem 2rem;
  }
}

.sheet-scrollable {
  min-height: var(--clipboard-sheet-min-height, 0px);
  max-height: var(--clipboard-sheet-max-height, 28rem);
}

.sheet-scrollable .sheet-body {
  min-height: 0;
  overflow-y: auto;
  overscroll-behavior: contain;
}

.sheet-scrollable .sheet-body:focus-visible {
  outline: 2px solid var(--patient);
  outline-offset: -2px;
}

.slide-left-leave-active,
.tear-leave-active {
  position: absolute;
  top: 0;
  left: 0;
  z-index: 1;
  width: 100%;
}

.slide-right-leave-active {
  position: absolute;
  inset: 0;
  overflow: hidden;
}

.slide-right-enter-active {
  z-index: 1;
}

.slide-left-leave-active {
  animation: sheet-pull 0.42s cubic-bezier(0.5, 0, 0.85, 0.5) both;
}

.slide-right-enter-active {
  animation: sheet-pull 0.42s cubic-bezier(0.5, 0, 0.85, 0.5) reverse both;
}

.tear-leave-active {
  animation: sheet-drop 0.6s cubic-bezier(0.6, 0, 0.9, 0.4) both;
}

.slide-left-enter-active,
.tear-enter-active {
  animation: sheet-uncover 0.48s ease-out both;
}

.slide-right-leave-active {
  animation: sheet-uncover 0.48s ease-out reverse both;
}

@keyframes sheet-pull {
  from {
    transform: translateX(0) rotate(0deg);
    box-shadow: 0 0.5rem 1rem -0.5rem rgb(46 26 10 / 0.4);
  }

  to {
    transform: translateX(calc(-50vw - 65%)) rotate(-5deg);
    box-shadow: 0 1.5rem 3rem -0.75rem rgb(46 26 10 / 0.5);
  }
}

@keyframes sheet-drop {
  from {
    transform: translateY(0) rotate(0deg);
    box-shadow: 0 0 0.75rem rgb(46 26 10 / 0.3);
  }

  to {
    transform: translateY(calc(100vh + 15%)) rotate(4deg);
    box-shadow: 0 0 2rem rgb(46 26 10 / 0.4);
  }
}

@keyframes sheet-uncover {
  from {
    filter: brightness(0.9);
  }

  to {
    filter: brightness(1);
  }
}

@media (prefers-reduced-motion: reduce) {
  .sheet {
    animation: none !important;
  }
}
</style>
