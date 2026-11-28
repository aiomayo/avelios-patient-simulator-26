import type { MaybeRefOrGetter } from 'vue'

export function useAutosize(
  area: MaybeRefOrGetter<HTMLTextAreaElement | null>,
  value: () => unknown,
) {
  function fit() {
    const element = toValue(area)
    if (!element || CSS.supports('field-sizing', 'content')) return
    element.style.height = 'auto'
    element.style.height = `${element.scrollHeight}px`
  }

  onMounted(fit)
  watch(value, () => nextTick(fit))
}
