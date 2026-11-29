import {
  CASE_BACK,
  CASE_BLURB,
  CASE_BLURB_TEXT,
  CASE_CREDITS,
  CASE_FEATURES,
  CASE_FINE_PRINT,
  CASE_FRONT,
  CASE_HIGHLIGHTS,
  CASE_INSIDE_LEFT,
  CASE_INSIDE_RIGHT,
  CASE_PAPER,
  CASE_PAPER_TEXT,
  CASE_REQUIREMENT_VALUES,
  CASE_REQUIREMENTS,
  CASE_REQUIREMENTS_BOX,
  CASE_TAGLINE,
  CASE_TEXTURE,
  type CaseImage,
} from '~engine/config/gameCase'
import { fitRect, mapRect, wrapText, type ImageFit, type Rect } from '~engine/domain/gameCase'

const FONT = 'ui-sans-serif, system-ui, sans-serif'
const PLASTIC = '#17181a'
const INK = '#111827'
const PRINT = '#475160'
const RULE = 'rgb(15 23 42 / 0.16)'
const NAVY = '#173a66'
const ACCENT = '#0f7c86'
const ORANGE = '#f28c1c'

export interface TextFace {
  canvas: HTMLCanvasElement
  regions: Rect[]
  surface: Rect
}

interface Face {
  canvas: HTMLCanvasElement
  context: CanvasRenderingContext2D
  scale: number
  toCanvas: (rect: Rect) => Rect
}

export async function loadImage(src: string) {
  const image = new Image()
  image.src = src
  await image.decode()
  return image
}

function blank(width: number, height: number) {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const context = canvas.getContext('2d')
  if (!context) throw new Error('Canvas 2D is not available.')
  return { canvas, context }
}

function face(image: HTMLImageElement, art: CaseImage, fit: ImageFit): Face {
  const { canvas, context } = blank(CASE_TEXTURE.width, CASE_TEXTURE.height)
  const placed = fitRect(art.crop, CASE_TEXTURE, fit)
  context.fillStyle = PLASTIC
  context.fillRect(0, 0, canvas.width, canvas.height)
  const { crop } = art
  context.drawImage(
    image,
    crop.x,
    crop.y,
    crop.width,
    crop.height,
    placed.x,
    placed.y,
    placed.width,
    placed.height,
  )
  return {
    canvas,
    context,
    scale: placed.width / crop.width,
    toCanvas: (rect) => mapRect(rect, crop, placed),
  }
}

function paragraph(
  context: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  width: number,
  lineHeight: number,
) {
  let line = y
  for (const row of wrapText(text, width, (value) => context.measureText(value).width)) {
    context.fillText(row, x, line)
    line += lineHeight
  }
  return line
}

function heading(
  context: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  width: number,
  size: number,
) {
  context.font = `600 ${size}px ${FONT}`
  context.fillStyle = PRINT
  context.letterSpacing = `${size * 0.08}px`
  context.fillText(text.toUpperCase(), x, y)
  context.letterSpacing = '0px'
  context.fillStyle = RULE
  context.fillRect(x, y + size * 0.45, width, Math.max(1, size * 0.06))
  return y + size * 1.55
}

export function coverFace(image: HTMLImageElement) {
  return face(image, CASE_FRONT, 'fill').canvas
}

export function trayFace(image: HTMLImageElement) {
  return face(image, CASE_INSIDE_RIGHT, 'contain').canvas
}

export function paperFace(image: HTMLImageElement): TextFace {
  const { canvas, context, scale, toCanvas } = face(image, CASE_INSIDE_LEFT, 'contain')
  const box = toCanvas(CASE_PAPER_TEXT)
  const body = 19 * scale
  const title = 17 * scale
  context.textBaseline = 'alphabetic'

  const block = (from: number, to: number) => ({
    x: box.x,
    y: from,
    width: box.width,
    height: to - from,
  })
  let y = heading(context, 'Key features', box.x, box.y + title, box.width, title)
  context.font = `400 ${body}px ${FONT}`
  for (const feature of CASE_FEATURES) {
    context.fillStyle = ACCENT
    context.beginPath()
    context.arc(box.x + body * 0.25, y - body * 0.32, body * 0.17, 0, Math.PI * 2)
    context.fill()
    context.fillStyle = INK
    y = paragraph(context, feature, box.x + body * 0.85, y, box.width - body * 0.85, body * 1.38)
    y += body * 0.5
  }
  const features = block(box.y, y - body * 1.5)

  const creditsTop = y + body * 0.9 - title
  y = heading(context, 'Credits', box.x, y + body * 0.9, box.width, title)
  context.font = `500 ${body}px ${FONT}`
  context.fillStyle = INK
  for (const name of CASE_CREDITS) {
    context.fillText(name, box.x, y)
    y += body * 1.45
  }
  return {
    canvas,
    regions: [features, block(creditsTop, y - body * 1.1)],
    surface: toCanvas(CASE_PAPER),
  }
}

export function backFace(image: HTMLImageElement): TextFace {
  const { canvas, context, scale, toCanvas } = face(image, CASE_BACK, 'fill')
  const box = toCanvas(CASE_BLURB_TEXT)
  const body = 19 * scale
  context.textBaseline = 'alphabetic'

  context.font = `italic 800 ${40 * scale}px ${FONT}`
  context.fillStyle = NAVY
  let y = paragraph(context, CASE_TAGLINE, box.x, box.y + 40 * scale, box.width, 46 * scale)

  context.font = `400 ${body}px ${FONT}`
  context.fillStyle = INK
  y = paragraph(context, CASE_BLURB, box.x, y + body * 0.6, box.width, body * 1.42)

  y += body * 0.7
  context.font = `600 ${body}px ${FONT}`
  for (const highlight of CASE_HIGHLIGHTS) {
    context.fillStyle = ORANGE
    context.fillText('✓', box.x, y)
    context.fillStyle = NAVY
    context.fillText(highlight, box.x + body * 1.3, y)
    y += body * 1.55
  }

  context.font = `400 ${15 * scale}px ${FONT}`
  context.fillStyle = PRINT
  context.fillText(CASE_FINE_PRINT, box.x, y + body * 0.3)
  const blurb = { x: box.x, y: box.y, width: box.width, height: y + body * 0.6 - box.y }

  context.font = `500 ${15 * scale}px ${FONT}`
  context.fillStyle = NAVY
  context.textBaseline = 'middle'
  const values = CASE_REQUIREMENT_VALUES
  CASE_REQUIREMENTS.forEach((requirement, index) => {
    const row = values.rows[index]
    if (row === undefined) return
    const at = toCanvas({ x: values.x, y: row, width: values.right - values.x, height: 0 })
    context.fillText(requirement.value, at.x, at.y, at.width)
  })
  return {
    canvas,
    regions: [blurb, toCanvas(CASE_REQUIREMENTS_BOX)],
    surface: { x: 0, y: 0, width: canvas.width, height: canvas.height },
  }
}

export function edgeFace(image: HTMLImageElement, strip: Rect, upright: boolean) {
  const { canvas, context } = upright
    ? blank(strip.height, strip.width)
    : blank(strip.width, strip.height)
  if (upright) {
    context.translate(strip.height, 0)
    context.rotate(Math.PI / 2)
  }
  context.drawImage(
    image,
    strip.x,
    strip.y,
    strip.width,
    strip.height,
    0,
    0,
    strip.width,
    strip.height,
  )
  return canvas
}
