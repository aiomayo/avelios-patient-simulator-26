<template>
  <div class="board" :class="{ 'board-static': staticPosition }">
    <div v-if="$slots.tabs" class="board-tabs">
      <div class="board-rail">
        <slot name="tabs" />
      </div>
    </div>
    <div class="board-back">
      <div class="board-stack">
        <slot />
      </div>
      <img class="board-clip" src="/clipboard-clip.webp" alt="" width="679" height="316" />
    </div>
  </div>
</template>

<script setup lang="ts">
defineProps<{ staticPosition?: boolean }>()
</script>

<style scoped>
.board {
  --w: var(--clipboard-board-width, min(100vw - 2rem, 46rem));
  --unit: calc(var(--w) / 1041);
  position: relative;
  width: var(--w);
  margin-inline: auto;
  animation: board-rise 0.7s var(--ease-glide) both;
}

.board-static {
  animation: none;
}

.board-back {
  position: relative;
  box-sizing: border-box;
  padding-bottom: 0.5rem;
  border-style: solid;
  border-color: transparent;
  border-width: calc(var(--unit) * 330) calc(var(--unit) * 47) calc(var(--unit) * 50);
  border-image: url('/clipboard.webp') 330 47 50 fill stretch;
}

.board-stack {
  --clip-cover: calc(var(--unit) * 90);
  position: relative;
  z-index: 0;
  margin-top: calc(var(--clip-cover) * -1);
}

.board-clip {
  position: absolute;
  top: calc(var(--unit) * -328);
  left: calc(var(--unit) * 134);
  width: calc(var(--unit) * 679);
  z-index: 1;
  height: auto;
  pointer-events: none;
  user-select: none;
}

.board-tabs {
  margin-bottom: 0.75rem;
}

@media (min-width: 64rem) {
  .board-tabs {
    position: absolute;
    top: calc(var(--unit) * 330 + 1.25rem);
    bottom: calc(var(--unit) * 50 + 1.25rem);
    left: calc(100% + 0.75rem);
    width: 10rem;
    margin: 0;
  }

  .board-rail {
    position: sticky;
    top: 1rem;
  }
}

@keyframes board-rise {
  from {
    transform: translateY(105vh);
  }
}

@media (prefers-reduced-motion: reduce) {
  .board {
    animation: none;
  }
}
</style>
