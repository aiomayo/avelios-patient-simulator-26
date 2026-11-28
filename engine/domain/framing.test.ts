import { describe, expect, it } from 'vitest'
import { FRAME_MOTION } from '~engine/config/avatar'
import {
  NO_INSETS,
  fitCamera,
  frameTarget,
  framedParts,
  keepsInView,
  onShot,
  sameShot,
  stepCamera,
  type BonePositions,
  type FramePoint,
  type FrameView,
} from '~engine/domain/framing'

const square: FrameView = { fov: 10, aspect: 1, insets: NO_INSETS }
const tan = Math.tan((5 * Math.PI) / 180)

const standing: BonePositions = {
  LeftEye: { x: 0.03, y: 1.6, z: 0.1 },
  RightEye: { x: -0.03, y: 1.6, z: 0.1 },
  LeftArm: { x: 0.18, y: 1.4, z: 0 },
  RightArm: { x: -0.18, y: 1.4, z: 0 },
  LeftForeArm: { x: 0.25, y: 1.15, z: 0 },
  RightForeArm: { x: -0.25, y: 1.15, z: 0 },
  LeftHand: { x: 0.27, y: 0.9, z: 0 },
  RightHand: { x: -0.27, y: 0.9, z: 0 },
}

const handsUp: BonePositions = {
  ...standing,
  LeftHand: { x: 0.45, y: 1.6, z: 0.1 },
  LeftHandMiddle3: { x: 0.47, y: 1.78, z: 0.1 },
  RightHand: { x: -0.45, y: 1.6, z: 0.1 },
  RightHandMiddle3: { x: -0.47, y: 1.78, z: 0.1 },
}

describe('fitCamera', () => {
  it('backs off until the point fills the view exactly', () => {
    const pose = fitCamera([{ x: 0, y: 1, z: 0, radius: 0.5 }], square, 0)
    expect(pose?.z).toBeCloseTo(0.5 / tan)
    expect(pose?.x).toBeCloseTo(0)
    expect(pose?.y).toBeCloseTo(1)
  })

  it('backs off further when the stage is narrow and the points are wide', () => {
    const points: FramePoint[] = [
      { x: -0.5, y: 1, z: 0, radius: 0.05 },
      { x: 0.5, y: 1, z: 0, radius: 0.05 },
    ]
    const wide = fitCamera(points, { ...square, aspect: 1.5 }, 0)
    const tall = fitCamera(points, { ...square, aspect: 0.6 }, 0)
    expect(tall!.z).toBeGreaterThan(wide!.z)
    expect(keepsInView(tall!, points, { ...square, aspect: 0.6 })).toBe(true)
  })

  it('lifts the subject above a covered strip at the bottom', () => {
    const points: FramePoint[] = [{ x: 0, y: 1, z: 0, radius: 0.3 }]
    const view = { ...square, insets: { ...NO_INSETS, bottom: 0.25 } }
    const pose = fitCamera(points, view, 0)
    expect(pose!.y).toBeLessThan(1)
    expect(keepsInView(pose!, points, view)).toBe(true)
    expect(keepsInView({ ...pose!, y: 1 }, points, view)).toBe(false)
  })

  it('keeps the head centered when there is room across', () => {
    const points: FramePoint[] = [
      { x: 0, y: 1.6, z: 0, radius: 0.15 },
      { x: 0.3, y: 1.2, z: 0, radius: 0.05 },
    ]
    expect(fitCamera(points, { ...square, aspect: 2 }, 0, 0)!.x).toBe(0)
  })

  it('gives up without points or with a broken view', () => {
    expect(fitCamera([], square, 0)).toBeNull()
    expect(fitCamera([{ x: 0, y: 0, z: 0, radius: 1 }], { ...square, aspect: 0 }, 0)).toBeNull()
  })

  it('ignores insets that would leave no room', () => {
    const points: FramePoint[] = [{ x: 0, y: 1, z: 0, radius: 0.5 }]
    const broken = { ...square, insets: { top: 0.5, right: 0, bottom: 0.5, left: 0 } }
    expect(fitCamera(points, broken, 0)).toEqual(fitCamera(points, square, 0))
  })
})

describe('framedParts', () => {
  it('keeps hands out of a calm head and shoulders shot', () => {
    expect(framedParts('bust', handsUp)).toEqual(['head', 'shoulders'])
  })

  it('adds only the hands that are in use', () => {
    expect(framedParts('raised', standing)).toEqual(['head', 'shoulders'])
    expect(framedParts('raised', handsUp)).toEqual(['head', 'shoulders', 'left_hand', 'right_hand'])
    const oneUp = { ...handsUp, RightHand: standing.RightHand }
    expect(framedParts('raised', oneUp)).toEqual(['head', 'shoulders', 'left_hand'])
  })

  it('always keeps posed limbs, even an arm held below the elbow', () => {
    expect(framedParts('raised', standing, ['right_arm'])).toEqual([
      'head',
      'shoulders',
      'right_arm',
    ])
    expect(framedParts('raised', handsUp, ['left_arm'])).toEqual([
      'head',
      'shoulders',
      'right_hand',
      'left_arm',
    ])
    expect(framedParts('full', standing, ['left_leg'])).toEqual([
      'head',
      'shoulders',
      'left_leg',
      'right_leg',
    ])
  })
})

describe('frameTarget', () => {
  const portrait: FrameView = { fov: 10, aspect: 0.67, insets: { ...NO_INSETS, bottom: 0.15 } }

  it('pulls back so both raised hands stay in view', () => {
    const bust = frameTarget('bust', handsUp, portrait)!
    const raised = frameTarget('raised', handsUp, portrait)!
    expect(raised.pose.z).toBeGreaterThan(bust.pose.z)
    expect(keepsInView(raised.pose, raised.points, portrait)).toBe(true)
    expect(keepsInView(bust.pose, raised.points, portrait)).toBe(false)
  })

  it('moves in closer for the face than for head and shoulders', () => {
    expect(frameTarget('face', standing, portrait)!.pose.z).toBeLessThan(
      frameTarget('bust', standing, portrait)!.pose.z,
    )
  })

  it('pulls back for the whole body and keeps a lifted foot in view', () => {
    const legUp: BonePositions = {
      ...standing,
      LeftUpLeg: { x: 0.1, y: 0.95, z: 0 },
      RightUpLeg: { x: -0.1, y: 0.95, z: 0 },
      LeftLeg: { x: 0.1, y: 0.95, z: 0.45 },
      RightLeg: { x: -0.1, y: 0.5, z: 0 },
      LeftFoot: { x: 0.1, y: 0.95, z: 0.9 },
      RightFoot: { x: -0.1, y: 0.08, z: 0 },
      LeftToeBase: { x: 0.1, y: 1, z: 1.05 },
      RightToeBase: { x: -0.1, y: 0.02, z: 0.12 },
    }
    const full = frameTarget('full', legUp, portrait, ['left_leg'])!
    expect(full.pose.z).toBeGreaterThan(frameTarget('raised', legUp, portrait)!.pose.z)
    expect(full.pose.z).toBeLessThan(FRAME_MOTION.farthest)
    expect(keepsInView(full.pose, full.points, portrait)).toBe(true)
    expect(full.shot.parts).toEqual(['head', 'shoulders', 'left_leg', 'right_leg'])
  })

  it('reports what it keeps in view', () => {
    expect(frameTarget('raised', handsUp, portrait)!.shot).toEqual({
      frame: 'raised',
      parts: ['head', 'shoulders', 'left_hand', 'right_hand'],
    })
    expect(frameTarget('bust', {}, portrait)).toBeNull()
  })
})

describe('sameShot', () => {
  it('compares the frame and the parts it keeps', () => {
    const shot = { frame: 'raised', parts: ['head', 'left_hand'] } as const
    expect(sameShot(null, { ...shot, parts: [...shot.parts] })).toBe(false)
    expect(sameShot({ ...shot, parts: [...shot.parts] }, { ...shot, parts: [...shot.parts] })).toBe(
      true,
    )
    expect(sameShot({ ...shot, parts: ['head'] }, { ...shot, parts: [...shot.parts] })).toBe(false)
  })
})

describe('onShot', () => {
  const view: FrameView = { fov: 10, aspect: 0.67, insets: NO_INSETS }
  const bust = frameTarget('bust', handsUp, view)!
  const raised = frameTarget('raised', handsUp, view)!

  it('is on the shot once the camera reached the new framing', () => {
    expect(onShot(stepCamera(null, raised, view, 16), raised, view)).toBe(true)
  })

  it('is not on the shot while the camera is still far from it', () => {
    expect(onShot(stepCamera(null, bust, view, 16), raised, view)).toBe(false)
  })

  it('is on the shot before the camera fully comes to rest', () => {
    let glide = stepCamera(null, bust, view, 16)
    let frames = 0
    while (!onShot(glide, raised, view) && frames < 600) {
      glide = stepCamera(glide, raised, view, 16, false, true)
      frames += 1
    }
    expect(onShot(glide, raised, view)).toBe(true)
    expect(glide.motion).not.toBe('rest')
  })
})

describe('stepCamera', () => {
  const view: FrameView = { fov: 10, aspect: 0.67, insets: NO_INSETS }
  const bust = frameTarget('bust', handsUp, view)!
  const raised = frameTarget('raised', handsUp, view)!

  it('starts on the target', () => {
    expect(stepCamera(null, raised, view, 16).pose).toEqual(raised.pose)
  })

  it('catches up quickly when something leaves the frame', () => {
    const start = stepCamera(null, bust, view, 16)
    const next = stepCamera(start, raised, view, 16)
    expect(next.motion).toBe('catch_up')
    expect(next.pose.z).toBeGreaterThan(start.pose.z)
    expect(next.pose.z).toBeLessThan(raised.pose.z)
  })

  it('glides instead of catching up when the move was planned', () => {
    const start = stepCamera(null, bust, view, 16)
    const sudden = stepCamera(start, raised, view, 16)
    const planned = stepCamera(start, raised, view, 16, false, true)
    expect(planned.motion).toBe('glide')
    expect(planned.pose.z).toBeGreaterThan(start.pose.z)
    expect(planned.pose.z).toBeLessThan(sudden.pose.z)
  })

  it('waits before it moves back in, then glides', () => {
    let glide = stepCamera(null, raised, view, 16)
    glide = stepCamera(glide, bust, view, FRAME_MOTION.holdMs / 2)
    glide = stepCamera(glide, bust, view, FRAME_MOTION.holdMs / 2)
    expect(glide.motion).toBe('rest')
    expect(glide.pose).toEqual(raised.pose)
    glide = stepCamera(glide, bust, view, FRAME_MOTION.holdMs / 2)
    expect(glide.motion).toBe('glide')
    expect(glide.pose.z).toBeLessThan(raised.pose.z)
    for (let frame = 0; frame < 600; frame += 1) glide = stepCamera(glide, bust, view, 16)
    expect(glide.motion).toBe('rest')
    expect(Math.abs(glide.pose.z - bust.pose.z) / bust.pose.z).toBeLessThan(0.01)
  })

  it('eases into a move instead of jumping to full speed', () => {
    let glide = stepCamera(null, raised, view, 16)
    while (glide.motion === 'rest') glide = stepCamera(glide, bust, view, 16)
    const steps: number[] = []
    for (let frame = 0; frame < 3; frame += 1) {
      const next = stepCamera(glide, bust, view, 16)
      steps.push(glide.pose.z - next.pose.z)
      glide = next
    }
    expect(steps[0]).toBeGreaterThan(0)
    expect(steps[1]).toBeGreaterThan(steps[0]!)
    expect(steps[2]).toBeGreaterThan(steps[1]!)
  })

  it('stays put while the head and body sway', () => {
    const swaying = (ms: number): BonePositions => {
      const sway = 0.03 * Math.sin((ms / 1000) * Math.PI)
      const nod = 0.015 * Math.sin((ms / 700) * Math.PI)
      return Object.fromEntries(
        Object.entries(standing).map(([bone, at]) => [
          bone,
          { x: at!.x + sway, y: at!.y + (bone.endsWith('Eye') ? nod : 0), z: at!.z },
        ]),
      )
    }
    for (const frame of ['face', 'bust'] as const) {
      let glide = stepCamera(null, frameTarget(frame, swaying(0), view)!, view, 16)
      const start = glide.pose
      for (let ms = 16; ms < 20_000; ms += 16) {
        glide = stepCamera(glide, frameTarget(frame, swaying(ms), view)!, view, 16)
        expect(glide.motion).toBe('rest')
      }
      expect(glide.pose).toEqual(start)
    }
  })

  it('recenters once the patient settles somewhere else', () => {
    const leaned = Object.fromEntries(
      Object.entries(standing).map(([bone, at]) => [bone, { ...at!, x: at!.x + 0.08 }]),
    )
    const moved = frameTarget('bust', leaned, view)!
    let glide = stepCamera(null, frameTarget('bust', standing, view)!, view, 16)
    for (let ms = 0; ms < 8000; ms += 16) glide = stepCamera(glide, moved, view, 16)
    expect(glide.motion).toBe('rest')
    expect(glide.pose.x).toBeCloseTo(moved.pose.x, 2)
  })

  it('cuts straight to the target when motion is reduced', () => {
    const start = stepCamera(null, bust, view, 16)
    expect(stepCamera(start, raised, view, 16, true).pose).toEqual(raised.pose)
  })
})
