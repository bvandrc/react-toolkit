import { createEvent, fireEvent } from '@testing-library/react'

import { buildTouchAt, touchAndMove } from '@/test-support'
import {
  exceedsMoveThreshold,
  type MoveThreshold,
  trackFingerDown,
  trackPress,
  trackScrollingDrag,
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

  it('sees the lift from a touch whose node was removed mid-touch', () => {
    const onLift = vi.fn()
    const finger = trackFingerDown(document, { onLift })
    onTestFinished(finger.abort)
    const row = document.body.appendChild(document.createElement('div'))

    fireEvent.touchStart(row, { touches: [FINGER] })
    row.remove()
    // Its lift goes only to the detached node.
    fireEvent.touchEnd(row, { touches: [] })

    expect(finger.isDown()).toBe(false)
    expect(onLift).toHaveBeenCalledOnce()
  })
})

describe('trackPress', () => {
  /** Longer than a press with no click is ever held for. */
  const PAST_NO_CLICK_TIMEOUT_MS = 1000
  const onEnd = vi.fn()

  beforeEach(() => {
    vi.useFakeTimers()
  })

  const createPress = () => {
    const press = trackPress(document, { onEnd })
    onTestFinished(press.abort)
    return press
  }

  it('ends the task after the click the press ends in, not at the release', () => {
    const press = createPress()
    fireEvent.pointerDown(document.body)
    expect(press.isPressing(), 'down').toBe(true)

    fireEvent.pointerUp(document.body)
    fireEvent.click(document.body)
    expect(onEnd, 'clicking').not.toHaveBeenCalled()
    vi.advanceTimersByTime(0)

    expect(onEnd, 'clicked').toHaveBeenCalledOnce()
    expect(press.isPressing(), 'clicked').toBe(false)
  })

  it('ends straight away on a cancel with no finger down', () => {
    createPress()
    fireEvent.pointerDown(document.body)

    fireEvent.pointerCancel(document.body)

    expect(onEnd).toHaveBeenCalledOnce()
  })

  it('ends once the finger lifts from a touch that turned into a scroll', () => {
    createPress()
    fireEvent.pointerDown(document.body)
    fireEvent.touchStart(document.body, {
      touches: [{ clientX: 0, clientY: 0 }],
    })
    // The browser taking the touch over to scroll.
    fireEvent.pointerCancel(document.body)
    expect(onEnd, 'scrolling').not.toHaveBeenCalled()

    fireEvent.touchEnd(document.body, { touches: [] })

    expect(onEnd, 'lifted').toHaveBeenCalledOnce()
  })

  it('ends once the finger lifts from a scroll whose touched node was removed', () => {
    createPress()
    const row = document.body.appendChild(document.createElement('div'))
    fireEvent.pointerDown(row)
    fireEvent.touchStart(row, { touches: [{ clientX: 0, clientY: 0 }] })
    fireEvent.pointerCancel(row)
    row.remove()

    fireEvent.touchEnd(row, { touches: [] })

    expect(onEnd).toHaveBeenCalledOnce()
  })

  it('ends a while after a release that never clicks', () => {
    createPress()
    fireEvent.pointerDown(document.body)

    fireEvent.pointerUp(document.body)
    vi.advanceTimersByTime(PAST_NO_CLICK_TIMEOUT_MS)

    expect(onEnd).toHaveBeenCalledOnce()
  })

  it('gives the node the press went down on, until it ends', () => {
    const press = createPress()
    const button = document.body.appendChild(document.createElement('button'))
    expect(press.target(), 'before the press').toBeNull()

    fireEvent.pointerDown(button)
    expect(press.target(), 'pressing').toBe(button)

    fireEvent.pointerCancel(button)
    expect(press.target(), 'ended').toBeNull()
  })

  it('drops a pending end once aborted', () => {
    const press = createPress()
    fireEvent.pointerDown(document.body)
    fireEvent.pointerUp(document.body)

    press.abort()
    vi.advanceTimersByTime(PAST_NO_CLICK_TIMEOUT_MS)

    expect(onEnd).not.toHaveBeenCalled()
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

  it('tells how long a touch rested before it turned into a drag', () => {
    const { target, tap } = createTracker()
    const touchStart = createEvent.touchStart(target, buildTouchAt(FINGER))
    const touchMove = createEvent.touchMove(
      target,
      buildTouchAt({ ...FINGER, clientY: 100 })
    )
    // A test DOM stamps both with the same moment, where a browser's are apart.
    Object.defineProperty(touchMove, 'timeStamp', {
      value: touchStart.timeStamp + 400,
    })

    fireEvent(target, touchStart)
    expect(tap.getRestMs(), 'still a tap').toBeNull()
    fireEvent(target, touchMove)
    expect(tap.getRestMs(), 'once a drag').toBeCloseTo(400)
  })
})

describe('trackScrollingDrag', () => {
  const FINGER = { clientX: 50, clientY: 300 }
  const createTracker = () => {
    const target = document.body.appendChild(document.createElement('div'))
    const drag = trackScrollingDrag(target)
    onTestFinished(drag.abort)
    return { target, drag }
  }
  const touchAndMoveAfter = (target: Element, restMs: number) => {
    const touchStart = createEvent.touchStart(target, buildTouchAt(FINGER))
    const touchMove = createEvent.touchMove(
      target,
      buildTouchAt({ ...FINGER, clientY: 100 })
    )
    // A test DOM stamps both with the same moment, where a browser's are apart.
    Object.defineProperty(touchMove, 'timeStamp', {
      value: touchStart.timeStamp + restMs,
    })
    fireEvent(target, touchStart)
    fireEvent(target, touchMove)
  }

  it('is a scrolling drag from a quick move until the finger lifts', () => {
    const { target, drag } = createTracker()

    fireEvent.touchStart(target, buildTouchAt(FINGER))
    expect(drag.isScrollingDrag(), 'still a tap').toBe(false)
    touchAndMoveAfter(target, 50)
    expect(drag.isScrollingDrag(), 'moving').toBe(true)

    fireEvent.touchEnd(target, { touches: [] })
    expect(drag.isScrollingDrag(), 'lifted, as momentum goes on').toBe(false)
  })

  it('never takes a long press that then moves for a scrolling drag', () => {
    const { target, drag } = createTracker()

    touchAndMoveAfter(target, 500)

    expect(drag.isScrollingDrag()).toBe(false)
  })
})
