import { fireEvent } from '@testing-library/react'

import { buildTouchAt, touchAndMove } from '@/test-support'
import {
  exceedsMoveThreshold,
  type MoveThreshold,
  trackFingerDown,
  trackTap,
} from '../gesture'

const FROM = { x: 100, y: 100 }

describe('exceedsMoveThreshold', () => {
  it('measures a number as the distance moved in any direction', () => {
    // 6 across and 8 down is 10 in all, so it's past a threshold of 9, not 10.
    const TO = { x: 106, y: 108 }

    expect(exceedsMoveThreshold(FROM, TO, 10), 'within').toBe(false)
    expect(exceedsMoveThreshold(FROM, TO, 9), 'past').toBe(true)
  })

  it('measures a named axis on its own, either way along it, leaving the other unbounded', () => {
    const THRESHOLD = { y: 10 } satisfies MoveThreshold

    expect(exceedsMoveThreshold(FROM, { x: 100, y: 89 }, THRESHOLD), 'up').toBe(
      true
    )
    expect(
      exceedsMoveThreshold(FROM, { x: 100, y: 111 }, THRESHOLD),
      'down'
    ).toBe(true)
    expect(
      exceedsMoveThreshold(FROM, { x: 900, y: 105 }, THRESHOLD),
      'far across, on the axis left out'
    ).toBe(false)
  })
})

describe('trackFingerDown', () => {
  const FINGER = { clientX: 50, clientY: 300 }

  it('is down from the first finger until the last one lifts', () => {
    const target = document.body.appendChild(document.createElement('div'))
    const finger = trackFingerDown(target)
    onTestFinished(finger.abort)

    fireEvent.touchStart(target, { touches: [FINGER] })
    fireEvent.touchStart(target, { touches: [FINGER, FINGER] })
    fireEvent.touchEnd(target, { touches: [FINGER] })
    expect(finger.isDown(), 'one still down').toBe(true)

    fireEvent.touchCancel(target, { touches: [] })
    expect(finger.isDown(), 'all lifted').toBe(false)
  })
})

describe('trackTap', () => {
  const FINGER = { clientX: 50, clientY: 300 }
  const createTracker = () => {
    const target = document.body.appendChild(document.createElement('div'))
    const onDrag = vi.fn()
    const tap = trackTap(target, { onDrag })
    onTestFinished(tap.abort)
    return { target, tap, onDrag }
  }

  it('keeps a touch a tap within the wobble, and drops it once, past it', () => {
    const { target, tap, onDrag } = createTracker()

    touchAndMove(target, FINGER, { ...FINGER, clientY: FINGER.clientY - 5 })
    expect(tap.isTap(), 'within').toBe(true)

    fireEvent.touchMove(target, buildTouchAt({ ...FINGER, clientY: 200 }))
    fireEvent.touchMove(target, buildTouchAt({ ...FINGER, clientY: 100 }))
    expect(tap.isTap(), 'past').toBe(false)
    expect(onDrag).toHaveBeenCalledOnce()
    expect(tap.getStart(), 'kept once a drag').toEqual({
      x: FINGER.clientX,
      y: FINGER.clientY,
    })
  })

  it('never counts a second finger down as a tap', () => {
    const { target, tap } = createTracker()

    fireEvent.touchStart(target, { touches: [FINGER, FINGER] })

    expect(tap.isTap()).toBe(false)
    expect(tap.getStart(), 'no one place it went down').toBeNull()
  })
})
