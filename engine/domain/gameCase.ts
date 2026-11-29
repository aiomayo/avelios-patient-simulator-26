import { clamp } from './clamp'

export interface Point {
  x: number
  y: number
}

export interface Size {
  width: number
  height: number
}

export interface Rect extends Point, Size {}

export interface Point3 extends Point {
  z: number
}

export type CaseFace = 'back' | 'paper'

export interface CaseFocus {
  target: Point3
  azimuth: number
}

export interface PanelFocus {
  center: Point
  distance: number
}

export type ImageFit = 'contain' | 'fill'

export interface CaseView {
  target: Point
  bounds: Size
}

export function fitRect(source: Size, target: Size, fit: ImageFit): Rect {
  if (fit === 'fill') return { x: 0, y: 0, width: target.width, height: target.height }
  const scale = Math.min(target.width / source.width, target.height / source.height)
  const width = source.width * scale
  const height = source.height * scale
  return { x: (target.width - width) / 2, y: (target.height - height) / 2, width, height }
}

export function mapPoint(point: Point, crop: Rect, placed: Rect): Point {
  return {
    x: placed.x + ((point.x - crop.x) * placed.width) / crop.width,
    y: placed.y + ((point.y - crop.y) * placed.height) / crop.height,
  }
}

export function mapRect(rect: Rect, crop: Rect, placed: Rect): Rect {
  const corner = mapPoint(rect, crop, placed)
  return {
    ...corner,
    width: (rect.width * placed.width) / crop.width,
    height: (rect.height * placed.height) / crop.height,
  }
}

export function centered(point: Point, panel: Size): Point {
  return { x: point.x - panel.width / 2, y: panel.height / 2 - point.y }
}

export function discPlacement(
  disc: { center: Point; diameter: number },
  crop: Rect,
  panel: Size,
): Point & { radius: number } {
  const placed = fitRect(crop, panel, 'contain')
  const center = centered(mapPoint(disc.center, crop, placed), panel)
  return { ...center, radius: ((disc.diameter / 2) * placed.width) / crop.width }
}

export function textureRect(rect: Rect, texture: Size, panel: Size): Point & Size {
  const sx = panel.width / texture.width
  const sy = panel.height / texture.height
  const center = centered(
    { x: (rect.x + rect.width / 2) * sx, y: (rect.y + rect.height / 2) * sy },
    panel,
  )
  return { ...center, width: rect.width * sx, height: rect.height * sy }
}

export function pickRegion(point: Point, regions: readonly Rect[]): Rect | undefined {
  let best: Rect | undefined
  let bestGap = Infinity
  for (const region of regions) {
    const dx = Math.max(region.x - point.x, 0, point.x - region.x - region.width)
    const dy = Math.max(region.y - point.y, 0, point.y - region.y - region.height)
    const gap = Math.hypot(dx, dy)
    if (gap < bestGap) {
      best = region
      bestGap = gap
    }
  }
  return best
}

export function focusTarget(
  face: CaseFace,
  size: Size & { depth: number },
  point: Point,
): CaseFocus {
  if (face === 'back') {
    return { target: { x: -point.x, y: point.y, z: -size.depth / 2 }, azimuth: Math.PI }
  }
  return { target: { x: point.x - size.width, y: point.y, z: size.depth / 2 }, azimuth: 0 }
}

export function visibleSize(distance: number, aspect: number, fovDegrees: number): Size {
  const height = 2 * distance * Math.tan((fovDegrees * Math.PI) / 360)
  return { width: height * aspect, height }
}

export function clampCenter(center: Point, visible: Size, surface: Point & Size): Point {
  const axis = (value: number, view: number, middle: number, extent: number) => {
    const slack = (extent - view) / 2
    return slack <= 0 ? middle : clamp(value, { min: middle - slack, max: middle + slack })
  }
  return {
    x: axis(center.x, visible.width, surface.x, surface.width),
    y: axis(center.y, visible.height, surface.y, surface.height),
  }
}

export function focusShot(
  text: Point & Size,
  surface: Point & Size,
  aspect: number,
  fovDegrees: number,
  margin = 1,
): PanelFocus {
  const wholeText = Math.max(text.height, text.width / aspect) * margin
  const noEdges = Math.min(surface.height, surface.width / aspect)
  const readable = text.width / aspect
  const height = Math.max(Math.min(wholeText, noEdges), readable)
  const visible = { width: height * aspect, height }
  const pad = (text.height * (margin - 1)) / 2
  const top = { x: text.x, y: text.y + text.height / 2 + pad - height / 2 }
  const start = height >= text.height + pad * 2 ? { x: text.x, y: text.y } : top
  return {
    center: clampCenter(start, visible, surface),
    distance: height / 2 / Math.tan((fovDegrees * Math.PI) / 360),
  }
}

export function wrapText(text: string, maxWidth: number, measure: (line: string) => number) {
  const lines: string[] = []
  let line = ''
  for (const word of text.split(/\s+/).filter(Boolean)) {
    const next = line ? `${line} ${word}` : word
    if (line && measure(next) > maxWidth) {
      lines.push(line)
      line = word
    } else {
      line = next
    }
  }
  if (line) lines.push(line)
  return lines
}

export function fitDistance(bounds: Size, aspect: number, fovDegrees: number, margin = 1) {
  const halfHeight = (Math.max(bounds.height, bounds.width / aspect) / 2) * margin
  return halfHeight / Math.tan((fovDegrees * Math.PI) / 360)
}

export function caseView(open: boolean, size: Size & { depth: number }): CaseView {
  if (!open) return { target: { x: 0, y: 0 }, bounds: { width: size.width, height: size.height } }
  return {
    target: { x: -size.width / 2, y: 0 },
    bounds: { width: size.width * 2 + size.depth, height: size.height },
  }
}

export function nearestAngle(from: number, to: number) {
  const turn = Math.PI * 2
  return to + Math.round((from - to) / turn) * turn
}

export function tweenProgress(elapsedMs: number, durationMs: number) {
  if (durationMs <= 0) return 1
  return clamp(elapsedMs / durationMs)
}

export function easeInOutCubic(t: number) {
  const x = clamp(t)
  return x < 0.5 ? 4 * x * x * x : 1 - (-2 * x + 2) ** 3 / 2
}

export function lerp(from: number, to: number, t: number) {
  return from + (to - from) * t
}
