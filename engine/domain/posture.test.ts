import { describe, expect, it } from 'vitest'
import { BODY_ROTATE_SPINE } from '~engine/config/avatar'
import {
  describePosture,
  limitHeadAngle,
  limitTorso,
  postureControls,
} from '~engine/domain/posture'

const DEGREE = Math.PI / 180

describe('limitHeadAngle', () => {
  it('keeps angles in range and drops zeros', () => {
    expect(limitHeadAngle({ turn: 30.4, tilt: 0, bow: -10 })).toEqual({
      angles: { turn: 30, bow: -10 },
      notes: [],
    })
  })

  it('straightens the head when every angle is zero or missing', () => {
    expect(limitHeadAngle({ tilt: 0 }).angles).toBeNull()
    expect(limitHeadAngle({}).angles).toBeNull()
    expect(limitHeadAngle(undefined).angles).toBeNull()
  })

  it('stops at the limit and says so', () => {
    expect(limitHeadAngle({ tilt: -90, bow: Number.NaN })).toEqual({
      angles: { tilt: -40 },
      notes: ['Your head stopped tilted 40° to your right, as far as it goes.'],
    })
  })
})

describe('limitTorso', () => {
  it('caps side bending and leaning', () => {
    const limited = limitTorso({ lean: 80, side: 20, twist: -20 })
    expect(limited.angles).toEqual({ lean: 35, side: 12, twist: -20 })
    expect(limited.notes).toHaveLength(2)
  })
})

describe('postureControls', () => {
  it('leaves the controllers alone without a head angle or torso', () => {
    expect(postureControls({ head_angle: null, torso: null })).toEqual({})
  })

  it('turns head degrees into radians for the head controllers', () => {
    const controls = postureControls({ head_angle: { turn: 20, bow: 10 }, torso: null })
    expect(controls.headRotateY).toBeCloseTo(20 * DEGREE)
    expect(controls.headRotateX).toBeCloseTo(10 * DEGREE)
    expect(controls.headRotateZ).toBeCloseTo(0)
    expect(controls.bodyRotateX).toBeUndefined()
  })

  it('tilts towards the left with a negative z rotation', () => {
    const controls = postureControls({ head_angle: { tilt: 15 }, torso: null })
    expect(controls.headRotateZ).toBeCloseTo(-15 * DEGREE)
  })

  it('spreads the lean over the spine so the upper body leans the asked angle', () => {
    const controls = postureControls({ head_angle: null, torso: { lean: 20 } })
    expect(controls.bodyRotateX! * BODY_ROTATE_SPINE.x).toBeCloseTo(20 * DEGREE)
    expect(controls.bodyRotateY).toBeCloseTo(0)
    expect(controls.bodyRotateZ).toBeCloseTo(0)
  })

  it('keeps the head level and facing ahead while the torso leans and turns', () => {
    const controls = postureControls({ head_angle: null, torso: { lean: 20, twist: 30 } })
    const headPitch =
      controls.bodyRotateX! * BODY_ROTATE_SPINE.x + controls.bodyRotateX! + controls.headRotateX!
    const headYaw =
      controls.bodyRotateY! * BODY_ROTATE_SPINE.y + controls.bodyRotateY! + controls.headRotateY!
    expect(headPitch).toBeCloseTo(0)
    expect(headYaw).toBeCloseTo(0)
  })

  it('adds the gaze head offset when no head angle is set', () => {
    const controls = postureControls(
      { head_angle: null, torso: { twist: 10 } },
      { x: 0.1, y: -0.2 },
    )
    const headYaw =
      controls.bodyRotateY! * BODY_ROTATE_SPINE.y + controls.bodyRotateY! + controls.headRotateY!
    expect(headYaw).toBeCloseTo(-0.2)
  })

  it('keeps every controller within -1 and 1', () => {
    const controls = postureControls({
      head_angle: { bow: 45, turn: 70, tilt: -40 },
      torso: { lean: -20, twist: -40, side: 12 },
    })
    for (const value of Object.values(controls)) {
      expect(Math.abs(value)).toBeLessThanOrEqual(1)
    }
  })
})

describe('describePosture', () => {
  it('describes the head and the upper body', () => {
    expect(
      describePosture({ head_angle: { tilt: -10, bow: 5 }, torso: { lean: -10, side: 5 } }),
    ).toEqual([
      'head tilted 10° to your right, tipped 5° forward, chin down',
      'upper body leaning 10° back, bent 5° to your left',
    ])
    expect(describePosture({ head_angle: null, torso: null })).toEqual([])
  })
})
