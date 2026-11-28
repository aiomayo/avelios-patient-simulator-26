import type { Ref } from 'vue'

export function useLevelVar(target: Ref<HTMLElement | null>, level: () => number) {
  let frame = 0
  let smoothed = 0

  function tick() {
    const el = target.value
    if (el) {
      const next = Math.min(1, Math.max(0, level()))
      smoothed += (next - smoothed) * (next > smoothed ? 0.35 : 0.12)
      el.style.setProperty('--level', smoothed.toFixed(3))
    }
    frame = requestAnimationFrame(tick)
  }

  onMounted(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    frame = requestAnimationFrame(tick)
  })

  onBeforeUnmount(() => cancelAnimationFrame(frame))
}
