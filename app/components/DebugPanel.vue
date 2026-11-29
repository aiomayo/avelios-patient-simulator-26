<template>
  <aside
    id="debug-panel"
    class="glass panel fixed top-20 right-5 bottom-28 z-40 flex w-[min(24rem,calc(100vw-2.5rem))] flex-col rounded-[2rem] sm:right-8"
    aria-label="Debug"
  >
    <header class="flex items-center gap-1 py-3 pr-3 pl-6">
      <h2 class="mr-auto text-sm font-semibold">Debug</h2>
      <UTooltip text="Copy as JSON">
        <button
          type="button"
          class="action focus-ring grid size-9 place-items-center rounded-full"
          aria-label="Copy debug data as JSON"
          @click="copy"
        >
          <UIcon :name="copied ? 'i-lucide-check' : 'i-lucide-copy'" class="size-4" />
        </button>
      </UTooltip>
      <UTooltip text="Close" :kbds="['D']">
        <button
          type="button"
          class="action focus-ring grid size-9 place-items-center rounded-full"
          aria-label="Close debug panel"
          @click="debug.setOpen(false)"
        >
          <UIcon name="i-lucide-x" class="size-4" />
        </button>
      </UTooltip>
    </header>

    <div class="min-h-0 flex-1 space-y-7 overflow-y-auto px-6 pb-6">
      <section aria-labelledby="debug-pipeline">
        <h3 id="debug-pipeline" class="label">Pipeline</h3>
        <ul v-if="stages" class="mt-2 space-y-3">
          <li v-for="stage in stages" :key="stage.tag" class="flex gap-3">
            <span
              class="mt-0.5 grid h-6 w-10 shrink-0 place-items-center rounded-full bg-wash text-[0.6875rem] font-semibold tracking-wide"
            >
              {{ stage.tag }}
            </span>
            <span class="min-w-0">
              <span class="block text-sm leading-snug font-medium break-words">
                {{ stage.model }}
              </span>
              <span class="flex flex-wrap gap-x-3 text-xs text-muted">
                <span v-for="part in stage.detail" :key="part">{{ part }}</span>
              </span>
            </span>
          </li>
        </ul>
        <p v-else class="mt-2 text-sm text-muted">Waiting for the agent to report its setup.</p>
      </section>

      <section aria-labelledby="debug-session">
        <h3 id="debug-session" class="label">Session</h3>
        <dl class="mt-2 grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-1.5 text-sm">
          <template v-for="row in sessionRows" :key="row.label">
            <dt class="text-muted">{{ row.label }}</dt>
            <dd class="min-w-0 truncate font-medium" :title="row.value">{{ row.value }}</dd>
          </template>
        </dl>
      </section>

      <section aria-labelledby="debug-body">
        <h3 id="debug-body" class="label">Body</h3>
        <dl class="mt-2 grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-1.5 text-sm">
          <template v-for="row in bodyRows" :key="row.label">
            <dt class="text-muted">{{ row.label }}</dt>
            <dd class="min-w-0 font-medium break-words">{{ row.value }}</dd>
          </template>
        </dl>
        <p v-if="persona?.manner" class="mt-3 text-sm leading-snug">
          <span class="text-muted">Case manner:</span> {{ persona.manner }}
        </p>
        <p v-if="persona && !persona.bodyControl" class="mt-3 text-xs text-muted">
          The AI cannot move the body with this setup. Set AVATAR_CONTROL=on or use Anthropic.
        </p>
      </section>

      <section v-if="persona?.cameraControl" aria-labelledby="debug-looks">
        <div class="flex items-baseline justify-between gap-3">
          <h3 id="debug-looks" class="label">Webcam looks</h3>
          <p v-if="debug.state.lookCount > 0" class="numeric text-xs text-muted">
            {{ debug.state.lookCount }} total
          </p>
        </div>
        <ol v-if="looks.length > 0" class="mt-2 space-y-2">
          <li v-for="look in looks" :key="look.index" class="flex items-baseline gap-1.5 text-sm">
            <span class="numeric w-7 shrink-0 text-muted">#{{ look.index }}</span>
            <span class="chip">{{ look.photos ? `${look.photos} photos` : 'camera off' }}</span>
            <span v-if="look.width" class="chip numeric">{{ look.width }} px</span>
            <span class="leading-snug" :class="{ 'text-muted': !look.reason }">
              {{ look.reason || 'No reason given' }}
            </span>
          </li>
        </ol>
        <p v-else class="mt-2 text-sm text-muted">
          No looks yet. The AI calls {{ CAMERA_TOOL_NAME }} when the student shows it something.
        </p>
      </section>

      <section aria-labelledby="debug-moves">
        <div class="flex items-baseline justify-between gap-3">
          <h3 id="debug-moves" class="label">Body moves</h3>
          <p v-if="debug.state.moveCount > 0" class="numeric text-xs text-muted">
            {{ debug.state.moveCount }} total
          </p>
        </div>
        <ol v-if="moves.length > 0" class="mt-2 space-y-3">
          <li v-for="move in moves" :key="move.index" class="text-sm">
            <div class="flex flex-wrap items-center gap-1.5">
              <span class="numeric w-7 shrink-0 text-muted">#{{ move.index }}</span>
              <span class="chip font-semibold">{{ move.source }}</span>
              <span v-for="part in move.parts" :key="part" class="chip">{{ part }}</span>
            </div>
            <p class="mt-1 pl-10 leading-snug" :class="{ 'text-muted': !move.reason }">
              {{ move.reason || 'No reason given' }}
            </p>
            <p class="mt-0.5 pl-10 text-xs text-muted">{{ move.outcome }}</p>
          </li>
        </ol>
        <p v-else class="mt-2 text-sm text-muted">
          No moves yet. The AI calls {{ BODY_TOOL_NAME }} when the student asks for something
          physical, and rarely on its own.
        </p>
      </section>

      <section aria-labelledby="debug-idle">
        <h3 id="debug-idle" class="label">Idle motion</h3>
        <p class="mt-1 text-xs text-muted">
          Played by the avatar on its own, not chosen by the AI. TalkingHead also blinks and lets
          head and eyes drift.
        </p>
        <dl class="mt-2 space-y-1.5 text-sm">
          <div
            v-for="row in idleRows"
            :key="row.motion"
            class="flex items-center gap-2"
            :title="row.hint"
          >
            <dt class="text-muted">{{ row.label }}</dt>
            <dd class="numeric ml-auto font-medium">{{ row.count }}</dd>
          </div>
        </dl>
      </section>

      <section aria-labelledby="debug-response">
        <div class="flex items-baseline justify-between gap-3">
          <h3 id="debug-response" class="label">Response time</h3>
          <p class="numeric text-xs text-muted">
            avg {{ formatDuration(debug.summary.averageMs) }}
          </p>
        </div>
        <template v-if="latest">
          <p class="numeric mt-1 text-3xl font-semibold tracking-tight">
            {{ formatDuration(latest.totalMs) }}
          </p>
          <div class="bar mt-3 h-2.5" role="img" :aria-label="latest.description">
            <span
              v-for="segment in latest.segments"
              :key="segment.key"
              :data-segment="segment.key"
              :style="{ flexGrow: Math.max(segment.ms, 1) }"
            />
          </div>
          <dl class="mt-3 space-y-1.5 text-sm">
            <div
              v-for="segment in latest.segments"
              :key="segment.key"
              class="flex items-center gap-2"
              :title="DEBUG_SEGMENTS[segment.key].hint"
            >
              <span class="swatch" :data-segment="segment.key" />
              <dt class="text-muted">{{ DEBUG_SEGMENTS[segment.key].label }}</dt>
              <dd class="numeric ml-auto font-medium">{{ formatDuration(segment.ms) }}</dd>
            </div>
          </dl>
        </template>
        <p v-else class="mt-2 text-sm text-muted">Appears after the first spoken reply.</p>
      </section>

      <section aria-labelledby="debug-turns">
        <div class="flex items-baseline justify-between gap-3">
          <h3 id="debug-turns" class="label">Turns</h3>
          <p v-if="debug.summary.turns > 0" class="numeric text-xs text-muted">
            {{ debug.summary.promptTokens }} in, {{ debug.summary.completionTokens }} out tokens
          </p>
        </div>
        <ol v-if="rows.length > 0" class="mt-2 space-y-3">
          <li v-for="row in rows" :key="row.id">
            <div class="flex items-center gap-3 text-sm">
              <span class="numeric w-7 shrink-0 text-muted">#{{ row.index }}</span>
              <div class="min-w-0 flex-1">
                <div
                  class="bar h-2"
                  role="img"
                  :aria-label="row.description"
                  :style="{ width: `${row.width}%` }"
                >
                  <span
                    v-for="segment in row.segments"
                    :key="segment.key"
                    :data-segment="segment.key"
                    :title="`${DEBUG_SEGMENTS[segment.key].label}: ${formatDuration(segment.ms)}`"
                    :style="{ flexGrow: Math.max(segment.ms, 1) }"
                  />
                </div>
              </div>
              <span class="numeric w-16 shrink-0 text-right font-medium">
                {{ row.cancelled ? 'cancelled' : formatDuration(row.totalMs) }}
              </span>
            </div>
            <p
              v-if="row.detail.length > 0"
              class="numeric mt-1 flex flex-wrap gap-x-3 pl-10 text-xs text-muted"
            >
              <span v-for="part in row.detail" :key="part">{{ part }}</span>
            </p>
          </li>
        </ol>
        <p v-else class="mt-2 text-sm text-muted">No turns yet.</p>
      </section>

      <section v-if="debug.state.errors.length > 0" aria-labelledby="debug-errors">
        <h3 id="debug-errors" class="label">Errors</h3>
        <ul class="mt-2 space-y-1.5 text-sm">
          <li v-for="(error, index) in debug.state.errors" :key="index" class="flex gap-2">
            <span class="shrink-0 text-muted">{{ error.source }}</span>
            <span class="min-w-0 break-words">{{ error.message }}</span>
          </li>
        </ul>
      </section>
    </div>
  </aside>
</template>

<script setup lang="ts">
import { BODY_TOOL_NAME } from '~engine/config/avatar'
import { CAMERA_TOOL_NAME } from '~engine/config/camera'
import {
  describeBodyCommand,
  describeMoveOutcome,
  formatDuration,
  turnResponseMs,
  turnSegments,
  type DebugSegment,
} from '~engine/domain/debug'
import { describeLimbs } from '~engine/domain/limbs'
import { describePosture } from '~engine/domain/posture'
import type { AvatarBody } from '~engine/schemas/avatar'
import { DEBUG_IDLE_MOTIONS, type DebugStage, type DebugTurn } from '~engine/schemas/debug'

const debug = useDebugStore()
const interview = useInterviewStore()
const toast = useToast()

const copied = ref(false)
let copiedTimer: ReturnType<typeof setTimeout> | undefined

function stageDetail(stage: DebugStage) {
  return [stage.provider, stage.endpoint, stage.voice, stage.language].filter(
    (part): part is string => Boolean(part),
  )
}

const stages = computed(() => {
  const pipeline = debug.state.pipeline
  if (!pipeline) return null
  return (['stt', 'llm', 'tts'] as const).map((key) => ({
    tag: key.toUpperCase(),
    model: pipeline[key].model,
    detail: stageDetail(pipeline[key]),
  }))
})

const sessionRows = computed(() => {
  const runtime = debug.state.runtime
  const session = debug.session
  const rows: Array<{ label: string; value: string }> = [
    { label: 'Connection', value: debug.connection },
    { label: 'Phase', value: interview.phase },
    { label: 'Patient', value: interview.patientState },
  ]
  if (session) {
    rows.push(
      { label: 'Room', value: session.room },
      { label: 'Identity', value: session.identity },
      { label: 'Server', value: session.server },
    )
  }
  if (runtime) {
    rows.push(
      { label: 'Agents SDK', value: runtime.agents },
      { label: 'Node', value: runtime.node },
    )
  }
  rows.push({ label: 'Build', value: import.meta.dev ? 'development' : 'production' })
  return rows
})

const persona = computed(() => debug.state.persona)

function bodyValue(body: AvatarBody, part: 'mood' | 'face' | 'eyes' | 'gaze' | 'hands') {
  return body[part].replaceAll('_', ' ')
}

const bodyRows = computed(() => {
  const body = interview.patientBody
  const shot = debug.frame
  const rows: Array<{ label: string; value: string }> = []
  if (persona.value) {
    rows.push({
      label: 'AI control',
      value: persona.value.bodyControl ? `on, via ${BODY_TOOL_NAME}` : 'off',
    })
    rows.push({ label: 'Start mood', value: persona.value.mood })
  }
  for (const part of ['mood', 'face', 'eyes', 'gaze', 'hands'] as const) {
    rows.push({ label: part[0]!.toUpperCase() + part.slice(1), value: bodyValue(body, part) })
  }
  rows.push({ label: 'Posture', value: describePosture(body).join('; ') || 'straight' })
  rows.push({ label: 'Limbs', value: describeLimbs(body.limbs).join('; ') || 'at rest' })
  if (shot) {
    rows.push({ label: 'Camera', value: DEBUG_FRAMES[shot.frame] })
    rows.push({
      label: 'In view',
      value: shot.parts.map((part) => DEBUG_FRAME_PARTS[part]).join(', '),
    })
  }
  return rows
})

const moves = computed(() =>
  debug.state.moves
    .map((move) => ({
      index: move.index,
      source: MOVE_SOURCE_LABELS[move.source],
      parts: describeBodyCommand(move.command),
      reason: move.reason,
      outcome: describeMoveOutcome(move.body, move.moment),
    }))
    .reverse(),
)

const looks = computed(() => [...debug.state.looks].reverse())

const idleRows = computed(() =>
  DEBUG_IDLE_MOTIONS.map((motion) => ({
    motion,
    ...DEBUG_IDLE[motion],
    count: debug.state.idle[motion],
  })),
)

function describe(segments: DebugSegment[]) {
  return segments
    .map((segment) => `${DEBUG_SEGMENTS[segment.key].label} ${formatDuration(segment.ms)}`)
    .join(', ')
}

function sum(segments: DebugSegment[]) {
  return segments.reduce((total, segment) => total + segment.ms, 0)
}

function turnDetail(turn: DebugTurn) {
  const parts: string[] = []
  if (turn.stt) parts.push(`STT ${formatDuration(turn.stt.durationMs)}`)
  if (turn.llm) {
    parts.push(`${turn.llm.promptTokens} in`, `${turn.llm.completionTokens} out`)
    if (turn.llm.tokensPerSecond > 0) parts.push(`${Math.round(turn.llm.tokensPerSecond)} tok/s`)
  }
  if (turn.tts) {
    parts.push(`${turn.tts.characters} chars`, `${formatDuration(turn.tts.audioDurationMs)} audio`)
  }
  return parts
}

const rows = computed(() => {
  const turns = debug.state.turns
  const longest = Math.max(1, ...turns.map((turn) => sum(turnSegments(turn))))
  return turns
    .map((turn) => {
      const segments = turnSegments(turn)
      return {
        id: turn.id,
        index: turn.index,
        segments,
        width: (sum(segments) / longest) * 100,
        totalMs: turnResponseMs(turn),
        cancelled: turn.cancelled,
        detail: turnDetail(turn),
        description: describe(segments) || 'No timings',
      }
    })
    .reverse()
})

const latest = computed(() => {
  const row = rows.value.find((entry) => entry.totalMs !== null)
  return row ? { ...row, description: describe(row.segments) } : null
})

async function copy() {
  try {
    await navigator.clipboard.writeText(JSON.stringify(debug.snapshot, null, 2))
    copied.value = true
    clearTimeout(copiedTimer)
    copiedTimer = setTimeout(() => {
      copied.value = false
    }, 1600)
  } catch {
    toast.add({ title: 'Could not copy', color: 'error' })
  }
}

onBeforeUnmount(() => clearTimeout(copiedTimer))
</script>

<style scoped>
.panel {
  --segment-turnEnd: var(--student);
  --segment-llm: color-mix(in oklab, var(--ui-text-highlighted) 72%, transparent);
  --segment-tts: var(--patient);
}

.action {
  color: var(--ui-text-muted);
  transition: background-color 0.3s var(--ease-glide);
}

.action:hover {
  background: var(--wash);
  color: var(--ui-text-highlighted);
}

.bar {
  display: flex;
  gap: 2px;
  min-width: 0.5rem;
  transition: width 0.4s var(--ease-glide);
}

.bar span {
  flex-basis: 0;
  min-width: 3px;
  border-radius: 9999px;
  transition: flex-grow 0.4s var(--ease-glide);
}

.chip {
  border-radius: 9999px;
  background: var(--wash);
  padding: 0.0625rem 0.5rem;
  font-size: 0.75rem;
}

.swatch {
  width: 0.625rem;
  height: 0.625rem;
  flex-shrink: 0;
  border-radius: 9999px;
}

[data-segment='turnEnd'] {
  background: var(--segment-turnEnd);
}

[data-segment='llm'] {
  background: var(--segment-llm);
}

[data-segment='tts'] {
  background: var(--segment-tts);
}

@media (prefers-reduced-motion: reduce) {
  .action,
  .bar,
  .bar span {
    transition: none;
  }
}
</style>
