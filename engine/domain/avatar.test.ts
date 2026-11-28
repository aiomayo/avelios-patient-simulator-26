import { describe, expect, it } from 'vitest'
import {
  BODY_MOMENT_SECONDS,
  GAZE_LIMITS,
  MOVE_STAGING,
  SPOTLIGHT_TIMING,
} from '~engine/config/avatar'
import {
  chooseFrame,
  avatarCue,
  describeBody,
  gazeToward,
  initialBody,
  moodFromExpression,
  moveBody,
  moveOrder,
  readyToMove,
  spotlightWait,
  spotlights,
} from '~engine/domain/avatar'
import {
  AVATAR_FACES,
  AVATAR_HANDS,
  AVATAR_MOODS,
  BodyCommandSchema,
  BodyMoveSchema,
} from '~engine/schemas/avatar'

function expression(mood: string) {
  return JSON.stringify({ expression: mood, mood })
}

describe('moodFromExpression', () => {
  it('maps livekit moods onto avatar moods', () => {
    expect(moodFromExpression(expression('anxious'), 'neutral')).toBe('fear')
    expect(moodFromExpression(expression('sad'), 'neutral')).toBe('sad')
    expect(moodFromExpression(expression('angry'), 'neutral')).toBe('angry')
    expect(moodFromExpression(expression('excited'), 'neutral')).toBe('happy')
    expect(moodFromExpression(expression('hopeful'), 'neutral')).toBe('happy')
    expect(moodFromExpression(expression('empathetic'), 'neutral')).toBe('love')
    expect(moodFromExpression(expression('curious'), 'fear')).toBe('neutral')
  })

  it('only ever returns a mood the avatar knows', () => {
    for (const mood of ['anxious', 'sad', 'angry', 'happy', 'playful', 'empathetic', 'curious']) {
      expect(AVATAR_MOODS).toContain(moodFromExpression(expression(mood), 'neutral'))
    }
  })

  it('keeps the fallback for calm, surprised and unknown moods', () => {
    expect(moodFromExpression(expression('calm'), 'fear')).toBe('fear')
    expect(moodFromExpression(expression('surprised'), 'sad')).toBe('sad')
    expect(moodFromExpression(expression('toString'), 'sad')).toBe('sad')
  })

  it('keeps the fallback for missing or malformed input', () => {
    expect(moodFromExpression(undefined, 'fear')).toBe('fear')
    expect(moodFromExpression('', 'fear')).toBe('fear')
    expect(moodFromExpression('not json', 'fear')).toBe('fear')
    expect(moodFromExpression('null', 'fear')).toBe('fear')
    expect(moodFromExpression('{"mood":3}', 'fear')).toBe('fear')
  })
})

describe('avatarCue', () => {
  it('rests while the interview is not live', () => {
    expect(avatarCue({ live: false, patientState: 'speaking', studentSpeaking: true })).toEqual({
      speaking: false,
      attention: 'rest',
    })
  })

  it('faces the student while speaking', () => {
    expect(avatarCue({ live: true, patientState: 'speaking', studentSpeaking: false })).toEqual({
      speaking: true,
      attention: 'student',
    })
  })

  it('looks away while thinking', () => {
    expect(avatarCue({ live: true, patientState: 'thinking', studentSpeaking: true })).toEqual({
      speaking: false,
      attention: 'away',
    })
  })

  it('attends to the student only while they talk', () => {
    expect(
      avatarCue({ live: true, patientState: 'listening', studentSpeaking: true }).attention,
    ).toBe('student')
    expect(
      avatarCue({ live: true, patientState: 'listening', studentSpeaking: false }).attention,
    ).toBe('rest')
  })
})

describe('gazeToward', () => {
  const origin = { x: 100, y: 100 }

  it('looks straight ahead when the pointer is on the origin', () => {
    expect(gazeToward(origin, origin, 300)).toEqual({ yaw: 0, pitch: 0 })
  })

  it('scales with distance inside the reach', () => {
    const gaze = gazeToward(origin, { x: 250, y: 100 }, 300)
    expect(gaze.yaw).toBeCloseTo(GAZE_LIMITS.yaw / 2)
    expect(gaze.pitch).toBeCloseTo(0)
  })

  it('turns left and up for a pointer above and to the left', () => {
    const gaze = gazeToward(origin, { x: 40, y: 40 }, 300)
    expect(gaze.yaw).toBeLessThan(0)
    expect(gaze.pitch).toBeLessThan(0)
  })

  it('clamps to the limits beyond the reach and keeps the direction', () => {
    const gaze = gazeToward(origin, { x: 5000, y: 100 }, 300)
    expect(gaze.yaw).toBeCloseTo(GAZE_LIMITS.yaw)
    const diagonal = gazeToward(origin, { x: 5000, y: 5000 }, 300)
    expect(diagonal.yaw / GAZE_LIMITS.yaw).toBeCloseTo(Math.SQRT1_2)
    expect(diagonal.pitch / GAZE_LIMITS.pitch).toBeCloseTo(Math.SQRT1_2)
  })

  it('looks straight ahead for a reach that is not positive', () => {
    expect(gazeToward(origin, { x: 300, y: 300 }, 0)).toEqual({ yaw: 0, pitch: 0 })
    expect(gazeToward(origin, { x: 300, y: 300 }, Number.NaN)).toEqual({ yaw: 0, pitch: 0 })
  })
})

describe('moveBody', () => {
  const start = initialBody('sad')

  it('starts relaxed with open eyes, facing the student', () => {
    expect(start).toEqual({
      mood: 'sad',
      face: 'relaxed',
      eyes: 'open',
      gaze: 'student',
      hands: 'rest',
      limbs: {},
    })
  })

  it('keeps the eyes closed until they are opened again', () => {
    const closed = moveBody(start, { eyes: 'closed' })
    expect(closed).toEqual({ body: { ...start, eyes: 'closed' }, moment: null })
    const smiling = moveBody(closed.body, { face: 'smile', hold: true })
    expect(smiling.body.eyes).toBe('closed')
    expect(moveBody(smiling.body, { eyes: 'open' }).body.eyes).toBe('open')
  })

  it('holds a face, gaze and hands only when asked to', () => {
    const held = moveBody(start, { face: 'smile', gaze: 'up', hands: 'show', hold: true })
    expect(held).toEqual({
      body: { ...start, face: 'smile', gaze: 'up', hands: 'show' },
      moment: null,
    })
  })

  it('plays unheld parts briefly and relaxes the held ones', () => {
    const held = moveBody(start, { face: 'frown', hands: 'show', hold: true }).body
    const brief = moveBody(held, { face: 'smile', gaze: 'left', hands: 'thumbs_up' })
    expect(brief.body).toEqual({ ...start, face: 'relaxed', hands: 'rest' })
    expect(brief.moment).toEqual({
      face: 'smile',
      gaze: 'left',
      hands: 'thumbs_up',
      seconds: BODY_MOMENT_SECONDS,
    })
  })

  it('never holds a laugh, a wink, an eye roll, a wave or a nod', () => {
    const move = moveBody(start, { face: 'laugh', hands: 'wave', head: 'nod', hold: true })
    expect(move.body).toEqual(start)
    expect(move.moment).toMatchObject({ face: 'laugh', hands: 'wave', head: 'nod' })
    for (const face of ['wink', 'eye_roll'] as const) {
      expect(moveBody(start, { face, hold: true }).moment?.face).toBe(face)
    }
  })

  it('releases held states with relaxed, rest and student', () => {
    const held = moveBody(start, { face: 'grin', gaze: 'down', hands: 'pray', hold: true }).body
    const released = moveBody(held, { face: 'relaxed', gaze: 'student', hands: 'rest' })
    expect(released).toEqual({ body: start, moment: null })
  })

  it('changes the mood and leaves the rest alone', () => {
    const held = moveBody(start, { hands: 'show', hold: true }).body
    expect(moveBody(held, { mood: 'happy' }).body).toEqual({ ...held, mood: 'happy' })
    expect(moveBody(held, {})).toEqual({ body: held, moment: null })
  })

  const forward = { raise: 90, direction: 'front', bend: 0 } as const

  it('holds both arms out in one command', () => {
    const move = moveBody(start, {
      limbs: [{ limb: 'both_arms', raise: 90, palm: 'down' }],
      hold: true,
    })
    expect(move).toEqual({
      body: {
        ...start,
        limbs: { left_arm: { ...forward, palm: 'down' }, right_arm: { ...forward, palm: 'down' } },
      },
      moment: null,
    })
  })

  it('poses limbs briefly for as many seconds as asked', () => {
    const move = moveBody(start, { limbs: [{ limb: 'right_leg', raise: 90 }], seconds: 10 })
    expect(move.body.limbs).toEqual({})
    expect(move.moment).toEqual({ limbs: { right_leg: forward }, seconds: 10 })
  })

  it('keeps the brief seconds between one and thirty', () => {
    expect(moveBody(start, { head: 'nod', seconds: 90 }).moment?.seconds).toBe(30)
    expect(moveBody(start, { head: 'nod', seconds: 0 }).moment?.seconds).toBe(1)
    expect(moveBody(start, { head: 'nod', seconds: Number.NaN }).moment?.seconds).toBe(
      BODY_MOMENT_SECONDS,
    )
  })

  it('changes one held limb and lowers another without touching the rest', () => {
    const held = moveBody(start, {
      limbs: [
        { limb: 'both_arms', raise: 90 },
        { limb: 'left_leg', raise: 90 },
      ],
      hold: true,
    }).body
    const next = moveBody(held, {
      limbs: [
        { limb: 'right_arm', raise: 180, direction: 'side' },
        { limb: 'left_leg', raise: 0 },
      ],
      hold: true,
    }).body
    expect(next.limbs).toEqual({
      left_arm: forward,
      right_arm: { raise: 180, direction: 'side', bend: 0 },
    })
  })

  it('puts the other leg down before lifting one', () => {
    const held = moveBody(start, { limbs: [{ limb: 'left_leg', raise: 45 }], hold: true }).body
    const move = moveBody(held, { limbs: [{ limb: 'right_leg', raise: 45 }], hold: true })
    expect(move.body.limbs).toEqual({ right_leg: { ...forward, raise: 45 } })
    expect(move.notes).toEqual(['You put your left leg down to stand on it.'])
  })

  it('reports limits and refusals as notes', () => {
    const move = moveBody(start, { limbs: [{ limb: 'both_legs', raise: 30 }], hold: true })
    expect(move.body.limbs).toEqual({ left_leg: { ...forward, raise: 30 } })
    expect(move.notes).toHaveLength(1)
  })

  it('lets an arm pose take over from a held hand gesture', () => {
    const held = moveBody(start, { hands: 'show', hold: true }).body
    expect(moveBody(held, { limbs: [{ limb: 'left_arm', raise: 90 }], hold: true }).body).toEqual({
      ...start,
      limbs: { left_arm: forward },
    })
    const legs = moveBody(held, { limbs: [{ limb: 'left_leg', raise: 30 }], hold: true }).body
    expect(legs.hands).toBe('show')
  })

  it('lowers posed arms when the hands rest', () => {
    const held = moveBody(start, {
      limbs: [
        { limb: 'both_arms', raise: 90 },
        { limb: 'right_leg', raise: 20 },
      ],
      hold: true,
    }).body
    expect(moveBody(held, { hands: 'rest' }).body.limbs).toEqual({
      right_leg: { ...forward, raise: 20 },
    })
  })

  it('produces moves the frontend schema accepts', () => {
    const limbs = [
      { limb: 'both_arms', raise: 250, direction: 'back', bend: 400, palm: 'up', hand: 'fist' },
      { limb: 'both_legs', raise: 45, bend: 30 },
    ] as const
    for (const hold of [true, false]) {
      const move = moveBody(start, { limbs: [...limbs], hold, seconds: 12 })
      expect(BodyMoveSchema.safeParse(move).success).toBe(true)
    }
    for (const face of AVATAR_FACES) {
      for (const hands of AVATAR_HANDS) {
        for (const hold of [true, false]) {
          const move = moveBody(start, { face, hands, head: 'shake', gaze: 'right', hold })
          expect(BodyMoveSchema.safeParse(move).success).toBe(true)
        }
      }
    }
  })
})

describe('BodyCommandSchema', () => {
  it('accepts partial commands and rejects unknown values', () => {
    expect(BodyCommandSchema.safeParse({ eyes: 'closed' }).success).toBe(true)
    expect(BodyCommandSchema.safeParse({}).success).toBe(true)
    expect(BodyCommandSchema.safeParse({ hands: 'juggle' }).success).toBe(false)
    expect(BodyCommandSchema.safeParse({ hold: 'yes' }).success).toBe(false)
  })
})

describe('describeBody', () => {
  it('states every part of the current body', () => {
    const { body } = moveBody(initialBody('sad'), { eyes: 'closed' })
    expect(describeBody(body)).toBe(
      'Done. Your body now: mood sad; face relaxed; eyes closed; looking at the student; hands resting.',
    )
  })

  it('mentions what happens only briefly', () => {
    const move = moveBody(initialBody('neutral'), { face: 'laugh', head: 'nod' })
    const text = describeBody(move.body, move.moment)
    expect(text).toContain('face relaxed')
    expect(text).toContain(
      `For about ${BODY_MOMENT_SECONDS} seconds you are also laughing, nodding`,
    )
  })

  it('describes held and brief limbs and passes on the notes', () => {
    const held = moveBody(initialBody('neutral'), {
      limbs: [{ limb: 'both_arms', raise: 90, palm: 'down' }],
      hold: true,
    })
    const text = describeBody(held.body, held.moment)
    expect(text).toContain('both arms raised 90° to the front, palms down')
    expect(text).not.toContain('hands resting')
    const brief = moveBody(held.body, { limbs: [{ limb: 'both_legs', raise: 45 }], seconds: 8 })
    expect(describeBody(brief.body, brief.moment, brief.notes)).toContain(
      'For about 8 seconds you hold your left leg lifted 45° to the front, then you go back to that. You cannot lift both legs',
    )
  })

  it('describes held hands and gaze', () => {
    const move = moveBody(initialBody('fear'), { gaze: 'up', hands: 'show', hold: true })
    const text = describeBody(move.body, move.moment)
    expect(text).toContain('looking up')
    expect(text).toContain('both hands held up')
    expect(text).not.toContain('seconds')
  })
})

describe('chooseFrame', () => {
  const still = { hands: 'rest', face: 'relaxed', eyes: 'open' } as const

  it('frames head and shoulders when nothing needs more room', () => {
    expect(chooseFrame(still)).toBe('bust')
  })

  it('pulls back for gestures that need the hands in view', () => {
    expect(chooseFrame({ ...still, hands: 'raise' })).toBe('raised')
    expect(chooseFrame({ ...still, hands: 'show' })).toBe('raised')
    expect(chooseFrame({ ...still, hands: 'shrug' })).toBe('waist')
  })

  it('lets hands win over a close-up of the face', () => {
    expect(chooseFrame({ hands: 'thumbs_up', face: 'wink', eyes: 'closed' })).toBe('chest')
  })

  it('shows the whole body for a posed leg and the arms for posed arms', () => {
    const leg = { left_leg: { raise: 30, direction: 'front', bend: 0 } } as const
    const arm = { right_arm: { raise: 30, direction: 'side', bend: 0 } } as const
    expect(chooseFrame({ ...still, hands: 'point', limbs: leg })).toBe('full')
    expect(chooseFrame({ ...still, eyes: 'closed', limbs: arm })).toBe('raised')
    expect(chooseFrame({ ...still, hands: 'shrug', limbs: arm })).toBe('waist')
    expect(chooseFrame({ ...still, limbs: {} })).toBe('bust')
  })

  it('moves in for closed eyes and small facial gestures', () => {
    expect(chooseFrame({ ...still, eyes: 'closed' })).toBe('face')
    expect(chooseFrame({ ...still, face: 'wink' })).toBe('face')
    expect(chooseFrame({ ...still, face: 'smile' })).toBe('bust')
  })
})

describe('spotlights', () => {
  it('widens the stage for raised arms, shrugs and legs', () => {
    expect(spotlights('raised')).toBe(true)
    expect(spotlights('waist')).toBe(true)
    expect(spotlights('full')).toBe(true)
  })

  it('keeps the stage small for the face, bust and chest', () => {
    expect(spotlights('face')).toBe(false)
    expect(spotlights('bust')).toBe(false)
    expect(spotlights('chest')).toBe(false)
  })
})

describe('spotlightWait', () => {
  it('does nothing when the stage already matches', () => {
    expect(spotlightWait({ on: true, wanted: true, onSince: 0, now: 50 })).toBeNull()
    expect(spotlightWait({ on: false, wanted: false, onSince: 0, now: 50 })).toBeNull()
  })

  it('grows at once', () => {
    expect(spotlightWait({ on: false, wanted: true, onSince: 0, now: 50 })).toBe(0)
  })

  it('lingers before shrinking so a lowered arm stays in view', () => {
    const now = 10_000
    expect(spotlightWait({ on: true, wanted: false, onSince: 0, now })).toBe(
      SPOTLIGHT_TIMING.lingerMs,
    )
  })

  it('stays grown for the minimum time after a brief move', () => {
    expect(spotlightWait({ on: true, wanted: false, onSince: 1000, now: 1200 })).toBe(
      Math.max(SPOTLIGHT_TIMING.lingerMs, SPOTLIGHT_TIMING.minMs - 200),
    )
  })
})

describe('moveOrder', () => {
  it('widens the frame before the body moves', () => {
    expect(moveOrder('bust', 'raised')).toBe('frame_first')
    expect(moveOrder('raised', 'full')).toBe('frame_first')
    expect(moveOrder('face', 'chest')).toBe('frame_first')
  })

  it('finishes the move before the frame tightens', () => {
    expect(moveOrder('raised', 'bust')).toBe('move_first')
    expect(moveOrder('full', 'waist')).toBe('move_first')
  })

  it('moves and frames together when the reach stays the same', () => {
    expect(moveOrder('bust', 'bust')).toBe('together')
    expect(moveOrder('raised', 'waist')).toBe('together')
  })
})

describe('readyToMove', () => {
  const settled = {
    sinceStaged: MOVE_STAGING.minLeadMs,
    sinceResize: MOVE_STAGING.quietMs,
    cameraOnShot: true,
  }

  it('starts once the stage stopped resizing and the camera rests', () => {
    expect(readyToMove(settled)).toBe(true)
  })

  it('waits for the stage to start resizing', () => {
    expect(readyToMove({ ...settled, sinceStaged: MOVE_STAGING.minLeadMs - 1 })).toBe(false)
  })

  it('waits while the stage is still resizing', () => {
    expect(readyToMove({ ...settled, sinceResize: 0 })).toBe(false)
  })

  it('waits while the camera is still far from the new shot', () => {
    expect(readyToMove({ ...settled, cameraOnShot: false })).toBe(false)
  })

  it('gives up waiting after the longest lead', () => {
    expect(
      readyToMove({ sinceStaged: MOVE_STAGING.maxLeadMs, sinceResize: 0, cameraOnShot: false }),
    ).toBe(true)
  })
})
