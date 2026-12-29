/**
 * @fileoverview Helpers for telling a press apart from a drag: how far a
 * pointer may move and still be pressing, and whether it has.
 */

import { isNotNil } from 'es-toolkit'
import type { RequireAtLeastOne } from 'type-fest'

import { clientPointOf, isNode } from './input'
import type { Point } from './layout'
import { createListeners } from './listeners'

/**
 * How far a finger can move, in px, and still be tapping or holding rather
 * than dragging. What the package's own gestures allow, so a consumer's can
 * match them.
 */
export const TAP_MAX_MOVE_PX = 10

/**
 * How far a pointer may move before it stops being a press.
 *
 * A number is the distance moved in any direction. Naming either axis gives
 * that one its own threshold, measured on its own, and leaves the other
 * unbounded.
 */
export type MoveThreshold = number | RequireAtLeastOne<Point>

/**
 * Whether a pointer that went down at `from` and is now at `to` has moved
 * further than `threshold` allows, turning a press into a drag.
 *
 * @example
 * ```ts
 * if (exceedsMoveThreshold(start, clientPointOf(event), TAP_MAX_MOVE_PX)) cancelTap()
 * ```
 */
export const exceedsMoveThreshold = (
  from: Point,
  to: Point,
  threshold: MoveThreshold
): boolean => {
  const moved = { x: Math.abs(to.x - from.x), y: Math.abs(to.y - from.y) }
  if (typeof threshold === 'number')
    return Math.hypot(moved.x, moved.y) > threshold

  // An axis the caller left out has no threshold, so no movement along it counts.
  const { x, y } = threshold
  return (isNotNil(x) && moved.x > x) || (isNotNil(y) && moved.y > y)
}

/**
 * Watches touches on `target`, telling whether any finger is down, and calls
 * `onLift` as the last one lifts.
 *
 * Lets a scroll the finger is making be told apart from momentum after it
 * lifts, or one made from script. A lift counts even when what the finger
 * went down on was removed mid-touch, whose touch events then never reach
 * `target`. The listeners are passive; `capture` runs them before the
 * target's own. `abort` takes them off.
 *
 * @example
 * ```ts
 * const finger = trackFingerDown(document, { capture: true })
 * listen('scroll', () => {
 *   if (finger.isDown()) onUserScroll()
 * })
 * ```
 */
export const trackFingerDown = (
  target: Document | HTMLElement,
  { capture = false, onLift }: { capture?: boolean; onLift?: () => void } = {}
) => {
  let isDown = false
  const { listen, signal, abort } = createListeners(target, {
    capture,
    passive: true,
  })
  const onTouch = (e: TouchEvent) => {
    const wasDown = isDown
    isDown = e.touches.length > 0
    if (wasDown && !isDown) onLift?.()
  }
  listen('touchstart', (e) => {
    onTouch(e)
    // A touch's events go to the node it started on, so one removed mid-touch
    // takes its lift with it. Heard there too, and taken off as the touch ends.
    const touched = e.target
    if (!touched || touched === target) return
    const touch = new AbortController()
    const endTouch = (event: Event) => {
      touch.abort()
      onTouch(event as TouchEvent)
    }
    signal.addEventListener('abort', () => touch.abort())
    for (const type of ['touchend', 'touchcancel'])
      touched.addEventListener(type, endTouch, {
        passive: true,
        signal: touch.signal,
      })
  })
  listen('touchend', onTouch)
  listen('touchcancel', onTouch)
  return { isDown: () => isDown, abort }
}

/**
 * Watches one-finger touches on `target`, telling whether the one in progress
 * is still a tap: down, and not moved past `TAP_MAX_MOVE_PX`.
 *
 * `onDrag` runs once per touch, as it moves too far to be one. A second
 * finger makes it a pinch, which is neither. `getStart` gives where the latest
 * one-finger touch went down, kept once it turns into a drag, so `onDrag` can
 * tell which way it went. `getRestMs` gives how long the latest one rested
 * before it turned into a drag, or null while it's still a tap: a browser
 * takes a finger that rests a while before moving as a long press, moving
 * the caret or a selection rather than scrolling. The listeners are passive,
 * so they never hold up scrolling; `capture` runs them before the target's
 * own. `abort` takes them off.
 *
 * @example
 * ```ts
 * useEffect(() => {
 *   const tap = trackTap(document, { capture: true })
 *   const { listen, abort } = createListeners(document)
 *   listen('touchend', () => {
 *     if (tap.isTap()) onTap()
 *   })
 *   return () => {
 *     tap.abort()
 *     abort()
 *   }
 * }, [])
 * ```
 */
export const trackTap = (
  target: Document | HTMLElement,
  {
    capture = false,
    onDrag,
  }: { capture?: boolean; onDrag?: (event: TouchEvent) => void } = {}
) => {
  let start: Point | null = null
  let isStillTap = false
  let startedAt = 0
  let restMs: number | null = null
  const { listen, abort } = createListeners(target, { capture, passive: true })
  listen('touchstart', (e) => {
    start = e.touches.length === 1 ? clientPointOf(e) : null
    isStillTap = start !== null
    startedAt = e.timeStamp
    restMs = null
  })
  listen('touchmove', (e) => {
    if (!(isStillTap && start)) return
    const point = clientPointOf(e)
    if (point && !exceedsMoveThreshold(start, point, TAP_MAX_MOVE_PX)) return
    isStillTap = false
    restMs = e.timeStamp - startedAt
    onDrag?.(e)
  })
  return {
    isTap: () => isStillTap,
    getStart: () => start,
    getRestMs: () => restMs,
    abort,
  }
}

/**
 * How long a finger can rest before moving and still be scrolling. A browser
 * takes a finger held about this long as a long press, which moves the caret
 * or a selection rather than scrolling.
 */
const SCROLL_START_MAX_MS = 300

/**
 * Watches touches on `target`, telling whether a finger is dragging the page
 * right now: down, and moved off soon after it touched.
 *
 * Lets a scroll the user is making be told apart from momentum after the
 * finger lifts, one made from script, and one the browser makes to follow a
 * long press moving the caret or a selection. The listeners are passive;
 * `capture` runs them before the target's own. `abort` takes them off.
 *
 * @example
 * ```ts
 * const drag = trackScrollingDrag(document, { capture: true })
 * listen('scroll', () => {
 *   if (drag.isScrollingDrag()) onUserScroll()
 * })
 * ```
 */
export const trackScrollingDrag = (
  target: Document | HTMLElement,
  { capture = false }: { capture?: boolean } = {}
) => {
  const finger = trackFingerDown(target, { capture })
  const tap = trackTap(target, { capture })
  return {
    isScrollingDrag: () => {
      const restMs = tap.getRestMs()
      return finger.isDown() && restMs !== null && restMs <= SCROLL_START_MAX_MS
    },
    abort: () => {
      finger.abort()
      tap.abort()
    },
  }
}

/** How long after release a press that never clicks is taken to be over. */
const NO_CLICK_TIMEOUT_MS = 500

/**
 * Watches presses on `target`, from the pointer going down until the press is
 * over, and calls `onEnd` as each one ends.
 *
 * A press ends the task after the click it ends in, which a tap only sends
 * once the finger lifts, so the click has reached its target first. A touch
 * that turns into a scroll ends once the finger lifts, and any other
 * `pointercancel` ends it straight away. A release that never clicks ends
 * half a second later. `target()` gives the node the press under way went
 * down on, or null between presses. `capture` runs the listeners before the
 * target's own, so one that stops the event can't hide it. `abort` takes them
 * off and drops a pending end.
 *
 * @example
 * ```ts
 * const press = trackPress(document, { capture: true, onEnd: applyLayout })
 * if (!press.isPressing()) applyLayout()
 * ```
 */
export const trackPress = (
  target: Document | HTMLElement,
  { capture = false, onEnd }: { capture?: boolean; onEnd?: () => void } = {}
) => {
  let pressTarget: Node | null = null
  let isPressing = false
  // Set once a touch turns into a scroll, which then ends as it lifts.
  let isScrolling = false
  let endTimeout: ReturnType<typeof setTimeout> | undefined

  const clearEnd = () => clearTimeout(endTimeout)
  const end = () => {
    clearEnd()
    isPressing = false
    isScrolling = false
    pressTarget = null
    onEnd?.()
  }
  const endIn = (ms: number) => {
    clearEnd()
    endTimeout = setTimeout(end, ms)
  }

  const { listen, abort } = createListeners(target, { capture })
  const finger = trackFingerDown(target, {
    capture,
    onLift: () => {
      if (isScrolling) end()
    },
  })
  listen('pointerdown', (e) => {
    clearEnd()
    isPressing = true
    isScrolling = false
    pressTarget = isNode(e.target) ? e.target : null
  })
  listen('pointerup', () => {
    if (isPressing) endIn(NO_CLICK_TIMEOUT_MS)
  })
  listen('pointercancel', () => {
    if (!isPressing) return
    if (finger.isDown()) isScrolling = true
    else end()
  })
  listen('click', () => {
    if (isPressing) endIn(0)
  })

  return {
    isPressing: () => isPressing,
    target: () => pressTarget,
    abort: () => {
      clearEnd()
      finger.abort()
      abort()
    },
  }
}
