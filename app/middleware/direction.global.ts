const DEPTHS: [prefix: string, depth: number][] = [
  ['/interview', 1],
  ['/debrief', 2],
]

function depthOf(path: string): number {
  return DEPTHS.find(([prefix]) => path.startsWith(prefix))?.[1] ?? 0
}

export default defineNuxtRouteMiddleware((to, from) => {
  if (import.meta.server) return
  const back = depthOf(to.path) < depthOf(from.path)
  document.documentElement.dataset.direction = back ? 'back' : 'forward'
})
