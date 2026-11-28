const DEPTHS: [prefix: string, depth: number][] = [
  ['/interview', 1],
  ['/debrief', 2],
]

const CLIPBOARD = '/personas'

function depthOf(path: string): number {
  return DEPTHS.find(([prefix]) => path.startsWith(prefix))?.[1] ?? 0
}

function directionOf(to: string, from: string): 'up' | 'down' | 'back' | 'forward' {
  if (to.startsWith(CLIPBOARD)) return 'up'
  if (from.startsWith(CLIPBOARD)) return 'down'
  return depthOf(to) < depthOf(from) ? 'back' : 'forward'
}

export default defineNuxtRouteMiddleware((to, from) => {
  if (import.meta.server) return
  document.documentElement.dataset.direction = directionOf(to.path, from.path)
})
