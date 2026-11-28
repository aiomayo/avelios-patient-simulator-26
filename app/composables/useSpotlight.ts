import type { Ref } from 'vue'
import { spotlightWait, spotlights } from '~engine/domain/avatar'
import type { AvatarFrame } from '~engine/schemas/avatar'

export function useSpotlight(frame: Ref<AvatarFrame>) {
  const on = ref(false)
  let onSince = 0
  let timer: ReturnType<typeof setTimeout> | undefined

  function set(next: boolean) {
    on.value = next
    if (next) onSince = Date.now()
  }

  watch(frame, (next) => {
    clearTimeout(timer)
    timer = undefined
    const wait = spotlightWait({
      on: on.value,
      wanted: spotlights(next),
      onSince,
      now: Date.now(),
    })
    if (wait === null) return
    if (wait === 0) set(true)
    else timer = setTimeout(() => set(false), wait)
  })

  onBeforeUnmount(() => clearTimeout(timer))

  return on
}
