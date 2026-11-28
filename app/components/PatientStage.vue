<template>
  <div ref="stage" class="stage glass" :class="{ ready: status === 'ready' }">
    <div ref="host" class="scene" aria-hidden="true" />
    <div class="standby" aria-hidden="true">
      <PatientAvatar :name="patient.name" size="lg" />
      <div v-if="status === 'loading'" class="progress">
        <span :style="{ transform: `scaleX(${progress})` }" />
      </div>
    </div>
    <div ref="caption" class="caption">
      <slot />
    </div>
  </div>
</template>

<script setup lang="ts">
import type { AvatarCue } from '~engine/domain/avatar'
import type { AvatarBody, AvatarFrame, AvatarMood } from '~engine/schemas/avatar'
import type { CaseSummary } from '~engine/schemas/case'

const props = defineProps<{
  patient: CaseSummary
  track: MediaStreamTrack | null
  level: () => number
  cue: AvatarCue
  mood: AvatarMood
  body: AvatarBody
  moments: PatientMoment[]
}>()

const emit = defineEmits<{ frame: [frame: AvatarFrame] }>()

const STAGE_EDGE_PX = 12

const stage = ref<HTMLElement | null>(null)
const host = ref<HTMLElement | null>(null)
const caption = ref<HTMLElement | null>(null)

function insets() {
  const el = caption.value
  const fade = el ? Number.parseFloat(getComputedStyle(el).paddingTop) / 2 : 0
  return {
    top: STAGE_EDGE_PX,
    right: STAGE_EDGE_PX,
    bottom: Math.max(STAGE_EDGE_PX, (el?.offsetHeight ?? 0) - fade),
    left: STAGE_EDGE_PX,
  }
}

useLevelVar(stage, props.level)
const debug = useDebugStore()

const { status, progress } = useTalkingHead(host, {
  avatar: talkingHeadAvatar(props.patient.avatar, props.patient.sex),
  track: () => props.track,
  level: props.level,
  cue: () => props.cue,
  mood: () => props.mood,
  body: () => props.body,
  moments: () => props.moments,
  onIdle: (motion) => debug.apply({ kind: 'idle', motion }),
  onFrame: (shot) => {
    debug.frame = shot
    emit('frame', shot.frame)
  },
  insets,
})
</script>

<style scoped>
.stage {
  display: grid;
  overflow: hidden;
  border-radius: 2rem;
}

.stage::before {
  content: '';
  position: absolute;
  inset: 0;
  z-index: -1;
  background:
    radial-gradient(
      130% 80% at 50% 115%,
      color-mix(in oklab, var(--patient) calc(30% + var(--level, 0) * 25%), transparent),
      transparent 72%
    ),
    linear-gradient(
      to bottom,
      color-mix(in oklab, var(--patient) 9%, transparent),
      color-mix(in oklab, var(--patient) 20%, transparent)
    );
}

.scene,
.standby,
.caption {
  grid-area: 1 / 1;
  min-width: 0;
  min-height: 0;
}

.scene {
  opacity: 0;
  transform: translateY(1.5%) scale(1.02);
  transition:
    opacity 0.9s var(--ease-glide),
    transform 1.2s var(--ease-glide);
}

.scene :deep(canvas) {
  display: block;
}

.standby {
  display: grid;
  place-content: center;
  justify-items: center;
  gap: 1.25rem;
  transition: opacity 0.5s var(--ease-glide);
}

.ready .scene {
  opacity: 1;
  transform: none;
}

.ready .standby {
  opacity: 0;
}

.progress {
  width: 4.5rem;
  height: 2px;
  overflow: hidden;
  border-radius: 9999px;
  background: var(--hairline);
}

.progress span {
  display: block;
  height: 100%;
  background: var(--patient);
  transform-origin: left;
  transition: transform 0.3s var(--ease-glide);
}

.caption {
  z-index: 1;
  align-self: end;
  padding: 2.25rem 1.5rem 1.125rem;
  background: linear-gradient(to top, var(--glass-fill-strong) 45%, var(--glass-fill));
  -webkit-backdrop-filter: blur(18px) saturate(160%);
  backdrop-filter: blur(18px) saturate(160%);
  -webkit-mask-image: linear-gradient(to top, #000 62%, transparent);
  mask-image: linear-gradient(to top, #000 62%, transparent);
}

@media (prefers-reduced-motion: reduce) {
  .scene,
  .standby,
  .progress span {
    transition: none;
  }

  .scene {
    transform: none;
  }
}
</style>
