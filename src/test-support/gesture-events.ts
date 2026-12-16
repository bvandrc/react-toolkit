/**
 * @fileoverview Test helpers that fire touch, wheel, and pointer gestures at
 * an element, for code that handles them, like `usePressHold` or
 * `useZoomPanGestures`.
 */

import { createEvent, fireEvent } from '@testing-library/react'
import { mapValues } from 'es-toolkit'

/** Where a finger is, in viewport coordinates, as a touch reports it. */
export type ClientPoint = Pick<Touch, 'clientX' | 'clientY'>

/** A touch event's init with one finger at `point`. */
export const buildTouchAt = (point: ClientPoint) => ({ touches: [point] })

/** Puts one finger down on `target` at `from`, then moves it to `to`, without lifting it. */
export const touchAndMove = (
  target: Element,
  from: ClientPoint,
  to: ClientPoint
) => {
  fireEvent.touchStart(target, buildTouchAt(from))
  fireEvent.touchMove(target, buildTouchAt(to))
}

/** Turns the wheel over `target` at `clientX`, with any other `init`, returning whether the page would scroll. */
export const turnWheel = (
  target: Element,
  clientX: number,
  deltaY: number,
  init?: WheelEventInit
) => {
  const event = createEvent.wheel(target, { deltaY })
  // The test DOM's WheelEvent drops a clientX, deltaX, or ctrlKey passed in,
  // which a browser's keeps.
  Object.defineProperties(
    event,
    mapValues({ clientX, ...init }, (value) => ({ value }))
  )
  return fireEvent(target, event)
}

/** Pinches a trackpad over `target` at each of `clientXs` in turn, spreading its fingers a little each time. */
export const pinchTrackpad = (target: Element, clientXs: number[]) =>
  clientXs.map((clientX) =>
    // A trackpad's pinch reaches the page as a wheel with ctrl held.
    turnWheel(target, clientX, -10, { ctrlKey: true })
  )

/** Drags a `pointerType` pointer across `target` from `fromX` to `toX`. */
export const dragPointer = (
  target: Element,
  pointerType: string,
  fromX: number,
  toX: number
) => {
  const init = { pointerId: 1, pointerType, buttons: 1, isPrimary: true }
  fireEvent.pointerDown(target, { ...init, clientX: fromX })
  fireEvent.pointerMove(target, { ...init, clientX: toX })
  fireEvent.pointerUp(target, { ...init, clientX: toX, buttons: 0 })
}
