/**
 * @fileoverview Touch events for gesture hooks' tests, which `fireEvent`
 * takes as plain objects; not shipped.
 */

import { fireEvent } from '@testing-library/react'

/** Where a finger is, in viewport coordinates, as a touch reports it. */
export interface ClientPoint {
  clientX: number
  clientY: number
}

/** A touch event's init with one finger at `point`. */
export const buildTouchAt = (point: ClientPoint) => ({ touches: [point] })

/** Puts one finger down on `target` at `from`, then moves it `distance` px straight up, without lifting it. */
export const touchAndMove = (
  target: Element,
  distance: number,
  from: ClientPoint = { clientX: 50, clientY: 300 }
) => {
  fireEvent.touchStart(target, buildTouchAt(from))
  fireEvent.touchMove(
    target,
    buildTouchAt({ ...from, clientY: from.clientY - distance })
  )
}
