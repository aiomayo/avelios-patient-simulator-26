import type { TalkingHead } from '@met4citizen/talkinghead'
import type { Ref } from 'vue'
import type { Avatar } from '~engine/schemas/avatar'
import type { CaseSummary } from '~engine/schemas/case'

const MAX_PIXEL_RATIO = 1.5
const SCENE = {
  cameraView: 'full',
  cameraY: 0.1,
  cameraDistance: 1.5,
  cameraRotateEnable: true,
  cameraPanEnable: false,
  cameraZoomEnable: true,
  avatarIdleEyeContact: 0.6,
  ...STAGE_LIGHT,
} as const

export type BodyPreviewStatus = 'loading' | 'ready' | 'failed'

export function useBodyPreview(
  host: Ref<HTMLElement | null>,
  avatar: Avatar,
  sex: CaseSummary['sex'],
) {
  const status = ref<BodyPreviewStatus>('loading')
  const progress = ref(0)
  let head: TalkingHead | null = null
  let unmounted = false

  onMounted(async () => {
    const el = host.value
    if (!el) return
    try {
      const { TalkingHead } = await import('@met4citizen/talkinghead')
      if (unmounted) return
      head = new TalkingHead(el, {
        lipsyncModules: [],
        ...SCENE,
        modelPixelRatio: Math.min(1, MAX_PIXEL_RATIO / window.devicePixelRatio),
      })
      await head.showAvatar(talkingHeadAvatar(avatar, sex), (event) => {
        if (event.lengthComputable) progress.value = event.loaded / event.total
      })
      if (unmounted) return
      status.value = 'ready'
    } catch {
      status.value = 'failed'
    } finally {
      if (unmounted) head?.dispose()
    }
  })

  onBeforeUnmount(() => {
    unmounted = true
    head?.dispose()
    head = null
  })

  return { status, progress }
}
