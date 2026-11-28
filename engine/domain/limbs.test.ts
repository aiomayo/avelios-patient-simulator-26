import { describe, expect, it } from 'vitest'
import {
  describeLimbs,
  expandLimbs,
  limbDirections,
  limbParts,
  limitLimb,
  resolveLimbs,
} from '~engine/domain/limbs'
import type { Vec3 } from '~engine/domain/framing'
import type { LimbPose } from '~engine/schemas/avatar'

function pose(raise: number, extra: Partial<LimbPose> = {}): LimbPose {
  return { raise, direction: 'front', bend: 0, ...extra }
}

function expectNear(actual: Vec3 | null, expected: Vec3) {
  expect(actual).not.toBeNull()
  expect(actual!.x).toBeCloseTo(expected.x)
  expect(actual!.y).toBeCloseTo(expected.y)
  expect(actual!.z).toBeCloseTo(expected.z)
}

const FORWARD = { x: 0, y: 0, z: 1 }
const UP = { x: 0, y: 1, z: 0 }
const DOWN = { x: 0, y: -1, z: 0 }

describe('limbDirections', () => {
  it('hangs straight down at 0 and points forward at 90 degrees to the front', () => {
    expectNear(limbDirections('left_arm', pose(0)).upper, DOWN)
    expectNear(limbDirections('left_arm', pose(90)).upper, FORWARD)
    expectNear(limbDirections('right_leg', pose(90)).upper, FORWARD)
  })

  it('points straight up at 180 degrees', () => {
    expectNear(limbDirections('right_arm', pose(180, { direction: 'side' })).upper, UP)
  })

  it('lifts each side outward to its own side', () => {
    const side = { direction: 'side' } as const
    expectNear(limbDirections('left_arm', pose(90, side)).upper, { x: 1, y: 0, z: 0 })
    expectNear(limbDirections('right_arm', pose(90, side)).upper, { x: -1, y: 0, z: 0 })
  })

  it('crosses the body towards the other side and goes back behind it', () => {
    const across = limbDirections('left_arm', pose(90, { direction: 'across' })).upper
    expect(across.x).toBeLessThan(0)
    expect(across.z).toBeGreaterThan(0)
    expect(limbDirections('right_arm', pose(90, { direction: 'across' })).upper.x).toBeGreaterThan(
      0,
    )
    expect(limbDirections('left_leg', pose(30, { direction: 'back' })).upper.z).toBeLessThan(0)
  })

  it('bends the elbow forward and up and the knee back and down', () => {
    expectNear(limbDirections('left_arm', pose(90, { bend: 90 })).lower, UP)
    expectNear(limbDirections('right_leg', pose(90, { bend: 90 })).lower, DOWN)
    expectNear(limbDirections('left_arm', pose(0, { bend: 90 })).lower, FORWARD)
    expectNear(limbDirections('left_leg', pose(0, { bend: 90 })).lower, { x: 0, y: 0, z: -1 })
  })

  it('bends an arm held out to the side forward', () => {
    expectNear(limbDirections('left_arm', pose(90, { direction: 'side', bend: 90 })).lower, FORWARD)
    expectNear(
      limbDirections('right_arm', pose(90, { direction: 'side', bend: 90 })).lower,
      FORWARD,
    )
  })

  it('carries the hinge along with the upper segment, across it', () => {
    expectNear(limbDirections('left_arm', pose(90)).hinge, { x: -1, y: 0, z: 0 })
    expectNear(limbDirections('left_arm', pose(90, { direction: 'side' })).hinge, DOWN)
    expectNear(limbDirections('right_leg', pose(0)).hinge, { x: 1, y: 0, z: 0 })
    const { upper, hinge } = limbDirections('right_arm', pose(180, { direction: 'diagonal' }))
    expect(upper.x * hinge.x + upper.y * hinge.y + upper.z * hinge.z).toBeCloseTo(0)
  })

  it('keeps the lower segment in line when straight', () => {
    const { upper, lower } = limbDirections('left_arm', pose(45, { direction: 'diagonal' }))
    expectNear(lower, upper)
  })

  it('turns the palm the way it was asked, across the forearm', () => {
    expectNear(limbDirections('left_arm', pose(90, { palm: 'down' })).palm, DOWN)
    expectNear(limbDirections('right_arm', pose(90, { palm: 'up' })).palm, UP)
    expectNear(limbDirections('left_arm', pose(90, { palm: 'inward' })).palm, { x: -1, y: 0, z: 0 })
    expectNear(limbDirections('right_arm', pose(90, { palm: 'inward' })).palm, { x: 1, y: 0, z: 0 })
    expectNear(limbDirections('left_arm', pose(0, { palm: 'forward' })).palm, FORWARD)
  })

  it('leaves the palm alone when it cannot face along the forearm', () => {
    expect(limbDirections('left_arm', pose(90, { palm: 'forward' })).palm).toBeNull()
    expect(limbDirections('left_arm', pose(90)).palm).toBeNull()
  })

  it('returns unit vectors', () => {
    const { upper, lower } = limbDirections(
      'right_arm',
      pose(130, { direction: 'diagonal', bend: 70 }),
    )
    expect(Math.hypot(upper.x, upper.y, upper.z)).toBeCloseTo(1)
    expect(Math.hypot(lower.x, lower.y, lower.z)).toBeCloseTo(1)
  })
})

describe('expandLimbs', () => {
  it('splits pairs into both sides', () => {
    expect(expandLimbs([{ limb: 'both_arms', raise: 90 }])).toEqual([
      { side: 'left_arm', command: { limb: 'both_arms', raise: 90 } },
      { side: 'right_arm', command: { limb: 'both_arms', raise: 90 } },
    ])
  })

  it('lets a later entry for the same limb win', () => {
    const expanded = expandLimbs([
      { limb: 'both_arms', raise: 90 },
      { limb: 'right_arm', raise: 180 },
    ])
    expect(expanded.map(({ side, command }) => [side, command.raise])).toEqual([
      ['left_arm', 90],
      ['right_arm', 180],
    ])
  })
})

describe('limitLimb', () => {
  it('fills in the defaults', () => {
    expect(limitLimb('left_arm', { limb: 'left_arm', raise: 90 })).toEqual({
      pose: { raise: 90, direction: 'front', bend: 0 },
      notes: [],
    })
  })

  it('clamps to what the joint can do and says so', () => {
    const back = limitLimb('left_arm', { limb: 'left_arm', raise: 120, direction: 'back' })
    expect(back.pose?.raise).toBe(60)
    expect(back.notes).toEqual(['Your left arm only goes 60° backwards, so it stopped there.'])
    const leg = limitLimb('right_leg', { limb: 'right_leg', raise: 170, bend: 200 })
    expect(leg.pose).toMatchObject({ raise: 120, bend: 140 })
    expect(leg.notes).toHaveLength(2)
  })

  it('treats negative and broken numbers as zero', () => {
    expect(limitLimb('left_arm', { limb: 'left_arm', raise: -20, bend: 90 }).pose).toMatchObject({
      raise: 0,
      bend: 90,
    })
    expect(
      limitLimb('left_arm', { limb: 'left_arm', raise: Number.NaN, bend: 30 }).pose?.raise,
    ).toBe(0)
  })

  it('rests a limb that is neither raised nor bent', () => {
    expect(limitLimb('left_arm', { limb: 'left_arm', raise: 0 }).pose).toBeNull()
    expect(limitLimb('left_arm', { limb: 'left_arm', raise: 0, hand: 'fist' }).pose).toEqual({
      raise: 0,
      direction: 'front',
      bend: 0,
      hand: 'fist',
    })
  })

  it('ignores hand shapes on legs', () => {
    expect(
      limitLimb('left_leg', { limb: 'left_leg', raise: 30, hand: 'fist', palm: 'up' }).pose,
    ).toEqual({ raise: 30, direction: 'front', bend: 0 })
  })
})

describe('resolveLimbs', () => {
  it('poses and rests limbs from one list', () => {
    expect(
      resolveLimbs([
        { limb: 'both_arms', raise: 90, palm: 'down' },
        { limb: 'left_leg', raise: 0 },
      ]),
    ).toEqual({
      poses: {
        left_arm: { raise: 90, direction: 'front', bend: 0, palm: 'down' },
        right_arm: { raise: 90, direction: 'front', bend: 0, palm: 'down' },
      },
      rested: ['left_leg'],
      notes: [],
    })
  })

  it('keeps one foot on the ground', () => {
    const both = resolveLimbs([{ limb: 'both_legs', raise: 45 }])
    expect(Object.keys(both.poses)).toEqual(['left_leg'])
    expect(both.notes).toEqual([
      'You cannot lift both legs while standing, so you only lifted your left leg.',
    ])
  })
})

describe('describeLimbs', () => {
  it('describes matching pairs together', () => {
    const arm = pose(90, { palm: 'down' })
    expect(describeLimbs({ left_arm: arm, right_arm: arm })).toEqual([
      'both arms raised 90° to the front, palms down',
    ])
  })

  it('describes joints, hands and lowered limbs', () => {
    expect(
      describeLimbs({
        left_arm: pose(0, { bend: 90, hand: 'fist' }),
        right_leg: pose(45, { bend: 90 }),
      }),
    ).toEqual([
      'left arm down, elbow bent 90°, hand in a fist',
      'right leg lifted 45° to the front, knee bent 90°',
    ])
  })

  it('says nothing for limbs at rest', () => {
    expect(describeLimbs({})).toEqual([])
  })
})

describe('limbParts', () => {
  it('names the frame parts of the posed limbs', () => {
    expect(limbParts({ right_arm: pose(90), left_leg: pose(30) })).toEqual([
      'right_arm',
      'left_leg',
    ])
    expect(limbParts({})).toEqual([])
  })
})
