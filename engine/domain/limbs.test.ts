import { describe, expect, it } from 'vitest'
import {
  describeLimbs,
  directionLabel,
  easeLimb,
  expandLimbs,
  handCurls,
  limbDirections,
  limbParts,
  limbSteps,
  limbSwing,
  limitLimb,
  raiseLimit,
  resolveLimbs,
} from '~engine/domain/limbs'
import { LIMB_DIRECTION_DEGREES, LIMB_MOTION } from '~engine/config/avatar'
import type { Vec3 } from '~engine/domain/framing'
import type { BodyPace, LimbDirection, LimbPose } from '~engine/schemas/avatar'

type PoseExtra = Partial<LimbPose> & { direction?: LimbDirection }

function pose(raise: number, { direction = 'front', ...extra }: PoseExtra = {}): LimbPose {
  return { raise, heading: LIMB_DIRECTION_DEGREES[direction], bend: 0, ...extra }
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

  it('turns a bent forearm up with outward rotation and down with inward rotation', () => {
    for (const side of ['left_arm', 'right_arm'] as const) {
      const goalPost = pose(90, { direction: 'side', bend: 90, rotation: 90 })
      expectNear(limbDirections(side, goalPost).lower, UP)
      const lowered = pose(90, { direction: 'side', bend: 90, rotation: -90 })
      expectNear(limbDirections(side, lowered).lower, DOWN)
    }
  })

  it('keeps the upper segment where it is when rotating', () => {
    const plain = limbDirections('right_arm', pose(70, { heading: 30, bend: 60 }))
    const turned = limbDirections('right_arm', pose(70, { heading: 30, bend: 60, rotation: 45 }))
    expectNear(turned.upper, plain.upper)
  })

  it('takes an exact heading between the named directions', () => {
    const between = limbDirections('left_arm', pose(90, { heading: 30 })).upper
    expect(between.x).toBeCloseTo(Math.sin(Math.PI / 6))
    expect(between.z).toBeCloseTo(Math.cos(Math.PI / 6))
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
      pose: { raise: 90, heading: 0, bend: 0 },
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
      heading: 0,
      bend: 0,
      hand: 'fist',
    })
  })

  it('ignores hand shapes on legs', () => {
    expect(
      limitLimb('left_leg', { limb: 'left_leg', raise: 30, hand: 'fist', palm: 'up' }).pose,
    ).toEqual({ raise: 30, heading: 0, bend: 0 })
  })
})

describe('limitLimb with fine controls', () => {
  it('lets heading win over direction', () => {
    const arm = limitLimb('left_arm', {
      limb: 'left_arm',
      raise: 90,
      direction: 'side',
      heading: 30,
    })
    expect(arm.pose?.heading).toBe(30)
  })

  it('clamps rotation, wrist and heading and says so', () => {
    const arm = limitLimb('right_arm', {
      limb: 'right_arm',
      raise: 90,
      heading: -120,
      rotation: 150,
      wrist: -120,
    })
    expect(arm.pose).toMatchObject({ heading: -60, rotation: 90, wrist: -80 })
    expect(arm.notes).toHaveLength(3)
  })

  it('rounds finger curls, spread and shrug into 0 to 100', () => {
    const arm = limitLimb('left_arm', {
      limb: 'left_arm',
      raise: 0,
      fingers: { index: -10, middle: 33.4, ring: 140 },
      spread: 250,
      shrug: 40.6,
    })
    expect(arm.pose).toEqual({
      raise: 0,
      heading: 0,
      bend: 0,
      fingers: { index: 0, middle: 33, ring: 100 },
      spread: 100,
      shrug: 41,
    })
  })

  it('does not rest an arm that only shrugs or only moves its wrist', () => {
    expect(limitLimb('left_arm', { limb: 'left_arm', raise: 0, shrug: 60 }).pose).not.toBeNull()
    expect(limitLimb('left_arm', { limb: 'left_arm', raise: 0, wrist: 30 }).pose).not.toBeNull()
    expect(limitLimb('left_arm', { limb: 'left_arm', raise: 0, rotation: 0 }).pose).toBeNull()
  })

  it('drops hand controls on legs but keeps hip rotation', () => {
    expect(
      limitLimb('left_leg', { limb: 'left_leg', raise: 30, rotation: 20, wrist: 30, shrug: 50 })
        .pose,
    ).toEqual({ raise: 30, heading: 0, bend: 0, rotation: 20 })
  })
})

describe('raiseLimit', () => {
  it('hits the anchors and goes in a straight line between them', () => {
    expect(raiseLimit('arm', 0)).toBe(180)
    expect(raiseLimit('arm', 180)).toBe(60)
    expect(raiseLimit('arm', 135)).toBe(120)
    expect(raiseLimit('arm', -20)).toBe(155)
    expect(raiseLimit('leg', 45)).toBe(90)
    expect(raiseLimit('leg', -60)).toBe(30)
  })
})

describe('directionLabel', () => {
  it('names the usual directions and gives degrees otherwise', () => {
    expect(directionLabel(90)).toBe('out to the side')
    expect(directionLabel(30)).toBe('at 30° out from the front')
    expect(directionLabel(-20)).toBe('at 20° across your body')
  })
})

describe('handCurls', () => {
  it('is null when only a hand shape is set', () => {
    expect(handCurls(pose(0, { hand: 'fist' }))).toBeNull()
  })

  it('starts from the hand shape and overrides the fingers that were set', () => {
    expect(
      handCurls(pose(0, { hand: 'fist', fingers: { index: 0, middle: 0 }, spread: 60 })),
    ).toEqual({
      curls: { thumb: 100, index: 0, middle: 0, ring: 100, pinky: 100 },
      spread: 60,
      thumbUp: false,
    })
  })

  it('starts from a relaxed hand and keeps a raised thumb up', () => {
    expect(handCurls(pose(0, { fingers: { pinky: 100 } }))?.curls).toEqual({
      thumb: 25,
      index: 25,
      middle: 25,
      ring: 25,
      pinky: 100,
    })
    expect(handCurls(pose(0, { hand: 'thumbs_up', spread: 10 }))?.thumbUp).toBe(true)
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
        left_arm: { raise: 90, heading: 0, bend: 0, palm: 'down' },
        right_arm: { raise: 90, heading: 0, bend: 0, palm: 'down' },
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

  it('describes fingers, rotation, wrist, shrug and an exact heading', () => {
    expect(
      describeLimbs({
        right_arm: pose(90, {
          heading: 30,
          bend: 90,
          rotation: 60,
          wrist: 40,
          shrug: 50,
          fingers: { thumb: 100, index: 0, middle: 0, ring: 100, pinky: 100 },
          spread: 60,
        }),
      }),
    ).toEqual([
      'right arm raised 90° at 30° out from the front, elbow bent 90°, upper arm turned 60° outward, shoulder pulled up 50%, wrist bent 40° back, thumb, ring and pinky curled, index and middle straight, fingers spread',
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

describe('limbSwing', () => {
  it('measures how far the limb travels in degrees', () => {
    expect(limbSwing('left_arm', undefined, pose(90))).toBeCloseTo(90)
    expect(limbSwing('left_arm', pose(90), pose(90, { direction: 'side' }))).toBeCloseTo(90)
    expect(limbSwing('right_leg', pose(30), pose(30))).toBeCloseTo(0)
  })

  it('counts a bending joint as travel', () => {
    expect(limbSwing('left_arm', pose(90), pose(90, { bend: 60 }))).toBeCloseTo(60)
  })
})

describe('limbSteps', () => {
  it('moves in one step that takes longer the farther the limbs travel', () => {
    const small = limbSteps({}, { left_arm: pose(20) })
    const large = limbSteps({}, { left_arm: pose(110) })
    expect(small).toHaveLength(1)
    expect(large).toHaveLength(1)
    expect(small[0]!.limbs).toEqual({ left_arm: pose(20) })
    expect(large[0]!.ms).toBeGreaterThan(small[0]!.ms)
  })

  it('stays within the shortest and longest move', () => {
    expect(limbSteps({}, {})[0]!.ms).toBe(LIMB_MOTION.minMs)
    const steps = limbSteps({}, { left_arm: pose(180), right_arm: pose(180) })
    const total = steps.reduce((sum, step) => sum + step.ms, 0)
    expect(total).toBeLessThanOrEqual(LIMB_MOTION.maxMs)
  })

  it('takes longer at a slow pace and less time at a quick one', () => {
    const to = { left_arm: pose(90) }
    const ms = (pace: BodyPace) => limbSteps({}, to, pace)[0]!.ms
    expect(ms('normal')).toBe(limbSteps({}, to)[0]!.ms)
    expect(ms('slow')).toBeGreaterThan(ms('normal'))
    expect(ms('quick')).toBeLessThan(ms('normal'))
  })

  it('raises an arm overhead through the front instead of swinging it backward', () => {
    const steps = limbSteps({}, { left_arm: pose(180), right_arm: pose(180) })
    expect(steps).toHaveLength(2)
    expect(steps[0]!.limbs).toEqual({
      left_arm: pose(LIMB_MOTION.viaRaise),
      right_arm: pose(LIMB_MOTION.viaRaise),
    })
    expect(steps[1]!.limbs).toEqual({ left_arm: pose(180), right_arm: pose(180) })
  })

  it('lowers a raised arm the way it went up', () => {
    const up = pose(170, { direction: 'side', palm: 'down' })
    const steps = limbSteps({ right_arm: up }, {})
    expect(steps).toHaveLength(2)
    expect(steps[0]!.limbs).toEqual({ right_arm: { ...up, raise: LIMB_MOTION.viaRaise } })
    expect(steps[1]!.limbs).toEqual({})
  })

  it('splits the time so the limb keeps its speed through the waypoint', () => {
    const [first, second] = limbSteps({}, { left_arm: pose(180) })
    expect(first!.ms).toBeCloseTo(second!.ms, -1)
    expect([first!.ease, second!.ease]).toEqual(['in', 'out'])
    const speed = (ease: 'in' | 'out', at: number, ms: number) =>
      (easeLimb(ease, at + 0.001) - easeLimb(ease, at - 0.001)) / (0.002 * ms)
    expect(speed('in', 0.999, first!.ms)).toBeCloseTo(speed('out', 0.001, second!.ms), 4)
  })

  it('moves the other limbs straight to their target in the first step', () => {
    const steps = limbSteps({}, { left_arm: pose(180), left_leg: pose(30) })
    expect(steps[0]!.limbs.left_leg).toEqual(pose(30))
    expect(steps[1]!.limbs.left_leg).toEqual(pose(30))
  })

  it('takes the hand and palm of the target at the waypoint', () => {
    const steps = limbSteps({}, { left_arm: pose(180, { palm: 'forward', hand: 'open' }) })
    expect(steps[0]!.limbs.left_arm).toEqual(
      pose(LIMB_MOTION.viaRaise, { palm: 'forward', hand: 'open' }),
    )
  })
})

describe('easeLimb', () => {
  it('starts at 0 and ends at 1 for every ease', () => {
    for (const ease of ['in', 'out', 'in_out'] as const) {
      expect(easeLimb(ease, 0)).toBe(0)
      expect(easeLimb(ease, 1)).toBe(1)
      expect(easeLimb(ease, 2)).toBe(1)
    }
  })

  it('starts and stops gently when it moves in one step', () => {
    expect(easeLimb('in_out', 0.05)).toBeLessThan(0.01)
    expect(easeLimb('in_out', 0.5)).toBeCloseTo(0.5)
    expect(easeLimb('in_out', 0.95)).toBeGreaterThan(0.99)
  })
})
