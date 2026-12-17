/**
 * @fileoverview Helpers for telling a press apart from a drag: how far a
 * pointer may move and still be pressing, and whether it has.
 */

import { isNotNil } from 'es-toolkit'
import type { RequireAtLeastOne } from 'type-fest'

import { clientPointOf } from './input'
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
 * Watches touches on `target`, telling whether any finger is down.
 *
 * Lets a scroll the finger is making be told apart from momentum after it
 * lifts, or one made from script. The listeners are passive; `capture` runs
 * them before the target's own. `abort` takes them off.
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
  { capture = false }: { capture?: boolean } = {}
) => {
  let isDown = false
  const { listen, abort } = createListeners(target, { capture, passive: true })
  const onTouch = (e: TouchEvent) => {
    isDown = e.touches.length > 0
  }
  listen('touchstart', onTouch)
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
 * tell which way it went. The listeners are passive, so they never hold up
 * scrolling; `capture` runs them before the target's own. `abort` takes them
 * off.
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
  const { listen, abort } = createListeners(target, { capture, passive: true })
  listen('touchstart', (e) => {
    start = e.touches.length === 1 ? clientPointOf(e) : null
    isStillTap = start !== null
  })
  listen('touchmove', (e) => {
    if (!(isStillTap && start)) return
    const point = clientPointOf(e)
    if (point && !exceedsMoveThreshold(start, point, TAP_MAX_MOVE_PX)) return
    isStillTap = false
    onDrag?.(e)
  })
  return { isTap: () => isStillTap, getStart: () => start, abort }
}
