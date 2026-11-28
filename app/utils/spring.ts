const SETTLED = 0.0005

export interface Spring {
  value: number
  velocity: number
  target: number
  stiffness: number
}

export function spring(value: number, stiffness: number): Spring {
  return { value, velocity: 0, target: value, stiffness }
}

export function advanceSpring(item: Spring, seconds: number): boolean {
  const pull = item.stiffness * item.stiffness * (item.target - item.value)
  item.velocity += (pull - 2 * item.stiffness * item.velocity) * seconds
  item.value += item.velocity * seconds
  if (Math.abs(item.target - item.value) > SETTLED || Math.abs(item.velocity) > SETTLED) {
    return false
  }
  item.value = item.target
  item.velocity = 0
  return true
}

export function snapSpring(item: Spring) {
  item.value = item.target
  item.velocity = 0
}
