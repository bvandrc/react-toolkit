/**
 * @fileoverview Helpers for telling a press apart from a drag: how far a
 * pointer may move and still be pressing, and whether it has.
 */

import type { RequireAtLeastOne } from 'type-fest'

import type { Point } from './layout'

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

  // An axis the caller left out is one it has no threshold for, so no movement
  // along it ever spends one.
  const { x = Number.POSITIVE_INFINITY, y = Number.POSITIVE_INFINITY } =
    threshold
  return moved.x > x || moved.y > y
}
