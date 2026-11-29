import { describe, expect, it } from 'vitest'
import { CASE_DISC, CASE_INSIDE_RIGHT, CASE_SIZE } from '~engine/config/gameCase'
import {
  caseView,
  clampCenter,
  centered,
  discPlacement,
  easeInOutCubic,
  fitDistance,
  fitRect,
  focusShot,
  focusTarget,
  lerp,
  mapPoint,
  mapRect,
  nearestAngle,
  pickRegion,
  textureRect,
  tweenProgress,
  visibleSize,
  wrapText,
} from '~engine/domain/gameCase'

describe('fitRect', () => {
  it('fills the whole target', () => {
    expect(fitRect({ width: 10, height: 20 }, { width: 30, height: 30 }, 'fill')).toEqual({
      x: 0,
      y: 0,
      width: 30,
      height: 30,
    })
  })

  it('contains a tall source and centers it horizontally', () => {
    expect(fitRect({ width: 10, height: 20 }, { width: 30, height: 30 }, 'contain')).toEqual({
      x: 7.5,
      y: 0,
      width: 15,
      height: 30,
    })
  })

  it('contains a wide source and centers it vertically', () => {
    expect(fitRect({ width: 40, height: 10 }, { width: 20, height: 20 }, 'contain')).toEqual({
      x: 0,
      y: 7.5,
      width: 20,
      height: 5,
    })
  })
})

describe('mapPoint and mapRect', () => {
  const crop = { x: 100, y: 50, width: 200, height: 100 }
  const placed = { x: 10, y: 20, width: 400, height: 50 }

  it('maps crop corners onto the placed corners', () => {
    expect(mapPoint({ x: 100, y: 50 }, crop, placed)).toEqual({ x: 10, y: 20 })
    expect(mapPoint({ x: 300, y: 150 }, crop, placed)).toEqual({ x: 410, y: 70 })
  })

  it('scales a rect with the crop', () => {
    expect(mapRect({ x: 150, y: 100, width: 50, height: 20 }, crop, placed)).toEqual({
      x: 110,
      y: 45,
      width: 100,
      height: 10,
    })
  })
})

describe('centered', () => {
  it('moves the origin to the panel center with y pointing up', () => {
    expect(centered({ x: 0, y: 0 }, { width: 2, height: 4 })).toEqual({ x: -1, y: 2 })
    expect(centered({ x: 1, y: 2 }, { width: 2, height: 4 })).toEqual({ x: 0, y: 0 })
  })
})

describe('discPlacement', () => {
  it('puts the disc on the hub of the tray, inside the back panel', () => {
    const disc = discPlacement(CASE_DISC, CASE_INSIDE_RIGHT.crop, CASE_SIZE)
    expect(disc.x).toBeCloseTo(-0.018, 2)
    expect(disc.y).toBeCloseTo(0.016, 2)
    expect(disc.radius).toBeCloseTo(0.556, 2)
    expect(Math.abs(disc.x) + disc.radius).toBeLessThan(CASE_SIZE.width / 2)
  })
})

describe('wrapText', () => {
  const measure = (line: string) => line.length

  it('breaks lines at word boundaries within the width', () => {
    expect(wrapText('one two three four', 9, measure)).toEqual(['one two', 'three', 'four'])
  })

  it('keeps a word that is longer than the width on its own line', () => {
    expect(wrapText('a extraordinary b', 5, measure)).toEqual(['a', 'extraordinary', 'b'])
  })

  it('returns no lines for blank text', () => {
    expect(wrapText('   ', 10, measure)).toEqual([])
  })
})

describe('fitDistance', () => {
  it('fits the height when the bounds are taller than the view', () => {
    expect(fitDistance({ width: 1, height: 2 }, 1, 90)).toBeCloseTo(1)
  })

  it('fits the width on a narrow view', () => {
    expect(fitDistance({ width: 2, height: 1 }, 0.5, 90)).toBeCloseTo(2)
  })

  it('applies the margin', () => {
    expect(fitDistance({ width: 1, height: 2 }, 1, 90, 1.5)).toBeCloseTo(1.5)
  })
})

describe('caseView', () => {
  it('centers the closed case on its own panel', () => {
    expect(caseView(false, CASE_SIZE)).toEqual({
      target: { x: 0, y: 0 },
      bounds: { width: CASE_SIZE.width, height: CASE_SIZE.height },
    })
  })

  it('centers the open case on the spine and frames both panels', () => {
    expect(caseView(true, CASE_SIZE)).toEqual({
      target: { x: -CASE_SIZE.width / 2, y: 0 },
      bounds: { width: CASE_SIZE.width * 2 + CASE_SIZE.depth, height: CASE_SIZE.height },
    })
  })
})

describe('nearestAngle', () => {
  it('picks the turn of the target angle that is closest to the start', () => {
    expect(nearestAngle(Math.PI + 0.5, 0)).toBeCloseTo(Math.PI * 2)
    expect(nearestAngle(-Math.PI + 0.5, 0)).toBeCloseTo(0)
    expect(nearestAngle(7, Math.PI)).toBeCloseTo(Math.PI * 3)
  })
})

describe('tweening', () => {
  it('reports progress and finishes at once without a duration', () => {
    expect(tweenProgress(250, 1000)).toBe(0.25)
    expect(tweenProgress(2000, 1000)).toBe(1)
    expect(tweenProgress(0, 0)).toBe(1)
  })

  it('eases in and out symmetrically', () => {
    expect(easeInOutCubic(0)).toBe(0)
    expect(easeInOutCubic(0.5)).toBe(0.5)
    expect(easeInOutCubic(1)).toBe(1)
    expect(easeInOutCubic(0.25)).toBeCloseTo(1 - easeInOutCubic(0.75))
  })

  it('interpolates between two values', () => {
    expect(lerp(2, 6, 0.25)).toBe(3)
  })
})

describe('textureRect', () => {
  it('turns a texture pixel rect into a centered panel rect with y pointing up', () => {
    expect(
      textureRect(
        { x: 0, y: 0, width: 50, height: 100 },
        { width: 100, height: 200 },
        { width: 2, height: 4 },
      ),
    ).toEqual({ x: -0.5, y: 1, width: 1, height: 2 })
  })
})

describe('pickRegion', () => {
  const top = { x: 0, y: 0, width: 10, height: 10 }
  const bottom = { x: 0, y: 30, width: 10, height: 10 }

  it('picks the region under the point', () => {
    expect(pickRegion({ x: 5, y: 35 }, [top, bottom])).toBe(bottom)
  })

  it('picks the nearest region when the point is outside all of them', () => {
    expect(pickRegion({ x: 5, y: 18 }, [top, bottom])).toBe(top)
    expect(pickRegion({ x: 40, y: 28 }, [top, bottom])).toBe(bottom)
  })

  it('finds nothing without regions', () => {
    expect(pickRegion({ x: 0, y: 0 }, [])).toBeUndefined()
  })
})

describe('focusTarget', () => {
  const point = { x: 0.1, y: -0.05 }

  it('looks at the back cover from behind, mirrored because the face points away', () => {
    expect(focusTarget('back', CASE_SIZE, point)).toEqual({
      target: { x: -0.1, y: -0.05, z: -CASE_SIZE.depth / 2 },
      azimuth: Math.PI,
    })
  })

  it('looks at the paper on the opened cover from the front', () => {
    expect(focusTarget('paper', CASE_SIZE, point)).toEqual({
      target: { x: 0.1 - CASE_SIZE.width, y: -0.05, z: CASE_SIZE.depth / 2 },
      azimuth: 0,
    })
  })
})

describe('visibleSize', () => {
  it('measures the view at a distance', () => {
    const view = visibleSize(1, 2, 90)
    expect(view.height).toBeCloseTo(2)
    expect(view.width).toBeCloseTo(4)
  })
})

describe('clampCenter', () => {
  const surface = { x: 0, y: 0, width: 2, height: 4 }

  it('keeps the view inside the surface', () => {
    expect(clampCenter({ x: 5, y: -5 }, { width: 1, height: 1 }, surface)).toEqual({
      x: 0.5,
      y: -1.5,
    })
  })

  it('centers an axis where the view is larger than the surface', () => {
    expect(clampCenter({ x: 0.7, y: 0.3 }, { width: 3, height: 1 }, surface)).toEqual({
      x: 0,
      y: 0.3,
    })
  })
})

describe('focusShot', () => {
  const view = (shot: { distance: number }, aspect: number) =>
    visibleSize(shot.distance, aspect, 90)
  const surface = { x: 0, y: 0, width: 1, height: 2 }

  it('fills a wide screen with the surface and starts at the top of a tall text', () => {
    const text = { x: 0, y: 0.4, width: 0.9, height: 1 }
    const shot = focusShot(text, surface, 2, 90, 1.1)
    expect(view(shot, 2).width).toBeCloseTo(1)
    expect(view(shot, 2).height).toBeCloseTo(0.5)
    expect(shot.center.x).toBeCloseTo(0)
    expect(shot.center.y + 0.25).toBeCloseTo(0.9 + 0.05)
  })

  it('keeps the whole text width readable on a narrow screen', () => {
    const text = { x: 0, y: 0, width: 0.9, height: 0.5 }
    const shot = focusShot(text, surface, 0.4, 90, 1.1)
    expect(view(shot, 0.4).width).toBeCloseTo(0.9)
    expect(shot.center).toEqual({ x: 0, y: 0 })
  })

  it('frames a small text with its margin when that stays on the surface', () => {
    const text = { x: 0.1, y: 0.2, width: 0.4, height: 0.4 }
    const shot = focusShot(text, surface, 1, 90, 1.1)
    expect(view(shot, 1).height).toBeCloseTo(0.44)
    expect(shot.center.x).toBeCloseTo(0.1)
    expect(shot.center.y).toBeCloseTo(0.2)
  })
})
