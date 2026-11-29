import {
  CASE_BACK,
  CASE_BLURB,
  CASE_BLURB_TEXT,
  CASE_CONTROLS,
  CASE_CREDITS,
  CASE_FEATURES,
  CASE_FINE_PRINT,
  CASE_FINE_PRINT_TEXT,
  CASE_FRONT,
  CASE_HEADLINE,
  CASE_HEADLINE_TEXT,
  CASE_HIGHLIGHTS,
  CASE_INSIDE_LEFT,
  CASE_INSIDE_RIGHT,
  CASE_PAPER,
  CASE_PAPER_TEXT,
  CASE_REQUIREMENT_VALUES,
  CASE_REQUIREMENTS,
  CASE_REQUIREMENTS_BOX,
  CASE_SHOTS,
  CASE_SHOTS_BOX,
  CASE_STEPS,
  CASE_STICKER,
  CASE_STICKER_AT,
  CASE_SUBTITLE,
  CASE_TEXTURE,
  CASE_TITLE,
  type CaseImage,
} from '~engine/config/gameCase'
import { fitRect, mapRect, wrapText, type ImageFit, type Rect } from '~engine/domain/gameCase'

const FONT = 'ui-sans-serif, system-ui, sans-serif'
const PLASTIC = '#17181a'
const INK = '#111827'
const PRINT = '#475160'
const NAVY = '#173a66'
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

function hanging(
  context: CanvasRenderingContext2D,
  marker: string,
  text: string,
  x: number,
  top: number,
  width: number,
  indent: number,
  line: number,
) {
  const baseline = top + line * 0.72
  context.fillStyle = PRINT
  context.fillText(marker, x, baseline)
  context.fillStyle = INK
  return paragraph(context, text, x + indent, baseline, width - indent, line) - line * 0.72
}

function paperLayout(context: CanvasRenderingContext2D, box: Rect, u: number) {
  const regions: Rect[] = []
  const body = 13 * u
  const line = 18.5 * u
  const font = `400 ${body}px ${FONT}`
  context.textBaseline = 'alphabetic'

  context.font = `700 ${21 * u}px ${FONT}`
  context.fillStyle = INK
  context.fillText(CASE_TITLE, box.x, box.y + 20 * u, box.width)
  context.font = font
  context.fillStyle = PRINT
  context.fillText(CASE_SUBTITLE, box.x, box.y + 42 * u, box.width)
  let top = box.y + 48 * u

  const section = (title: string, content: (from: number) => number) => {
    const start = top + 22 * u
    context.font = `700 ${14 * u}px ${FONT}`
    context.fillStyle = INK
    context.fillText(title, box.x, start + 13 * u)
    context.font = font
    top = content(start + 22 * u)
    regions.push({ x: box.x, y: start, width: box.width, height: top - start })
  }

  const list = (items: readonly string[], marker: (index: number) => string, indent: number) => {
    return (from: number) => {
      let at = from
      items.forEach((item, index) => {
        at = hanging(context, marker(index), item, box.x, at, box.width, indent, line) + 3 * u
      })
      return at - 3 * u
    }
  }

  section(
    'How to play',
    list(CASE_STEPS, (index) => `${index + 1}.`, 18 * u),
  )
  section(
    'Features',
    list(CASE_FEATURES, () => '–', 15 * u),
  )
  section('Controls', (from) => {
    let at = from
    for (const control of CASE_CONTROLS) {
      context.font = `700 ${body}px ${FONT}`
      context.fillStyle = INK
      context.fillText(control.key, box.x, at + line * 0.72)
      context.font = font
      context.fillText(control.action, box.x + 20 * u, at + line * 0.72, box.width - 20 * u)
      at += line
    }
    return at
  })
  section('Credits', (from) => {
    let at = from
    CASE_CREDITS.forEach((credit, index) => {
      context.fillStyle = index ? PRINT : INK
      at = paragraph(context, credit, box.x, at + line * 0.72, box.width, line) - line * 0.72
    })
    return at
  })

  return { bottom: top, regions }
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
  const probe = blank(1, 1).context
  const fits = (unit: number) => paperLayout(probe, box, unit).bottom <= box.y + box.height
  let low = scale * 0.6
  let high = scale * 1.25
  for (let step = 0; step < 12; step += 1) {
    const middle = (low + high) / 2
    if (fits(middle)) low = middle
    else high = middle
  }
  const unit = low
  const { regions } = paperLayout(context, box, unit)
  return { canvas, regions, surface: toCanvas(CASE_PAPER) }
}

function headline(context: CanvasRenderingContext2D, box: Rect, u: number) {
  context.font = `italic 900 100px ${FONT}`
  const widest = Math.max(...CASE_HEADLINE.map((text) => context.measureText(text).width))
  const size = Math.min(58 * u, (box.width / widest) * 100)
  context.font = `italic 900 ${size}px ${FONT}`
  context.lineJoin = 'round'
  let baseline = box.y + size * 0.86
  let bottom = baseline
  CASE_HEADLINE.forEach((text, index) => {
    context.fillStyle = '#0b2447'
    context.fillText(text, box.x + size * 0.03, baseline + size * 0.07)
    context.strokeStyle = '#fff'
    context.lineWidth = size * 0.16
    context.strokeText(text, box.x, baseline)
    if (index === CASE_HEADLINE.length - 1) {
      const gradient = context.createLinearGradient(0, baseline - size * 0.75, 0, baseline)
      gradient.addColorStop(0, '#ffc23a')
      gradient.addColorStop(1, '#f2701c')
      context.fillStyle = gradient
    } else {
      context.fillStyle = NAVY
    }
    context.fillText(text, box.x, baseline)
    bottom = baseline + size * 0.2
    baseline += size * 1.02
  })
  return bottom
}

function sticker(context: CanvasRenderingContext2D, x: number, y: number, radius: number) {
  context.save()
  context.translate(x, y)
  context.rotate((-12 * Math.PI) / 180)
  const points = 18
  context.beginPath()
  for (let index = 0; index < points * 2; index += 1) {
    const r = index % 2 ? radius * 0.84 : radius
    const angle = (index * Math.PI) / points
    context.lineTo(Math.cos(angle) * r, Math.sin(angle) * r)
  }
  context.closePath()
  const gradient = context.createRadialGradient(0, -radius * 0.3, radius * 0.1, 0, 0, radius)
  gradient.addColorStop(0, '#ffe066')
  gradient.addColorStop(1, '#f7931e')
  context.shadowColor = 'rgb(11 36 71 / 0.35)'
  context.shadowBlur = radius * 0.18
  context.shadowOffsetY = radius * 0.06
  context.fillStyle = gradient
  context.fill()
  context.shadowColor = 'transparent'
  context.lineWidth = radius * 0.06
  context.strokeStyle = '#fff'
  context.stroke()
  context.textAlign = 'center'
  context.fillStyle = NAVY
  context.font = `italic 900 ${radius * 0.95}px ${FONT}`
  context.fillText(CASE_STICKER.value, 0, radius * 0.22)
  context.font = `800 ${radius * 0.24}px ${FONT}`
  context.fillText(CASE_STICKER.label, 0, radius * 0.5)
  context.restore()
}

function screenshots(
  context: CanvasRenderingContext2D,
  shots: HTMLImageElement,
  box: Rect,
  u: number,
) {
  const count = CASE_SHOTS.captions.length
  const cell = box.width / count
  const pad = 5 * u
  const width = cell - 26 * u
  const height = (width * CASE_SHOTS.size.height) / CASE_SHOTS.size.width
  const caption = 24 * u
  CASE_SHOTS.captions.forEach((label, index) => {
    context.save()
    context.translate(box.x + cell * (index + 0.5), box.y + box.height / 2)
    context.rotate(((CASE_SHOTS.tilts[index] ?? 0) * Math.PI) / 180)
    const frameWidth = width + pad * 2
    const frameHeight = height + pad + caption
    const left = -frameWidth / 2
    const top = -frameHeight / 2
    context.shadowColor = 'rgb(11 36 71 / 0.38)'
    context.shadowBlur = 16 * u
    context.shadowOffsetY = 6 * u
    context.fillStyle = '#fff'
    context.fillRect(left, top, frameWidth, frameHeight)
    context.shadowColor = 'transparent'
    const source = CASE_SHOTS.size
    context.drawImage(
      shots,
      index * source.width,
      0,
      source.width,
      source.height,
      left + pad,
      top + pad,
      width,
      height,
    )
    context.strokeStyle = 'rgb(15 23 42 / 0.12)'
    context.lineWidth = Math.max(1, u)
    context.strokeRect(left + pad, top + pad, width, height)
    context.font = `600 ${13 * u}px ${FONT}`
    context.fillStyle = INK
    context.textAlign = 'center'
    context.fillText(label, 0, top + pad + height + caption * 0.64)
    context.textAlign = 'left'
    context.restore()
  })
}

export function backFace(image: HTMLImageElement, shots: HTMLImageElement): TextFace {
  const { canvas, context, scale: u, toCanvas } = face(image, CASE_BACK, 'fill')
  context.textBaseline = 'alphabetic'

  const title = toCanvas(CASE_HEADLINE_TEXT)
  headline(context, title, u)
  const badge = toCanvas({ ...CASE_STICKER_AT, width: 0, height: 0 })
  sticker(context, badge.x, badge.y, CASE_STICKER_AT.radius * u)

  const box = toCanvas(CASE_BLURB_TEXT)
  const body = 19 * u
  context.font = `500 ${body}px ${FONT}`
  context.fillStyle = INK
  let y = paragraph(context, CASE_BLURB, box.x, box.y + body, box.width, body * 1.42)
  y += body * 0.9
  const row = 31 * u
  for (const highlight of CASE_HIGHLIGHTS) {
    context.fillStyle = ORANGE
    context.beginPath()
    context.arc(box.x + 4 * u, y - 6 * u, 4 * u, 0, Math.PI * 2)
    context.fill()
    context.font = `600 ${18 * u}px ${FONT}`
    context.fillStyle = NAVY
    context.fillText(highlight, box.x + 20 * u, y)
    y += row
  }
  const story = {
    x: title.x,
    y: title.y,
    width: badge.x + CASE_STICKER_AT.radius * u - title.x,
    height: y - row + 12 * u - title.y,
  }

  const gallery = toCanvas(CASE_SHOTS_BOX)
  screenshots(context, shots, gallery, u)

  const fine = toCanvas(CASE_FINE_PRINT_TEXT)
  context.font = `400 ${11.5 * u}px ${FONT}`
  context.fillStyle = PRINT
  paragraph(context, CASE_FINE_PRINT, fine.x, fine.y + 11.5 * u, fine.width, 15.5 * u)

  context.font = `600 ${15 * u}px ${FONT}`
  context.fillStyle = NAVY
  context.textBaseline = 'middle'
  const values = CASE_REQUIREMENT_VALUES
  CASE_REQUIREMENTS.forEach((requirement, index) => {
    const at = values.rows[index]
    if (at === undefined) return
    const cell = toCanvas({ x: values.x, y: at, width: values.right - values.x, height: 0 })
    context.fillText(requirement.value, cell.x, cell.y, cell.width)
  })
  const table = toCanvas(CASE_REQUIREMENTS_BOX)
  const bottom = {
    x: fine.x,
    y: fine.y,
    width: fine.width,
    height: table.y + table.height - fine.y,
  }
  return {
    canvas,
    regions: [story, gallery, bottom],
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
