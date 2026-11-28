const DEPTHS: [prefix: string, depth: number][] = [
  ['/interview', 1],
  ['/debrief', 2],
]

const CLIPBOARDS = ['/personas', '/diagnosis']

function depthOf(path: string): number {
  return DEPTHS.find(([prefix]) => path.startsWith(prefix))?.[1] ?? 0
}

function onClipboard(path: string): boolean {
  return CLIPBOARDS.some((prefix) => path.startsWith(prefix))
}

function directionOf(to: string, from: string): 'up' | 'down' | 'back' | 'forward' {
  if (onClipboard(to)) return 'up'
  if (onClipboard(from)) return 'down'
  return depthOf(to) < depthOf(from) ? 'back' : 'forward'
}

export default defineNuxtRouteMiddleware((to, from) => {
  if (import.meta.server) return
  document.documentElement.dataset.direction = directionOf(to.path, from.path)
})
