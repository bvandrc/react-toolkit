/**
 * @fileoverview Holds a change back until the press under way has finished,
 * so a layout shift it causes can't move the pressed control out from under
 * it.
 */

import { useCallback, useEffect, useMemo, useRef } from 'react'

import { useTimer } from './useTimer'
import { createListeners, isNode, trackFingerDown } from './utils'

/** How long after release a press that never clicks is taken to be over. */
const NO_CLICK_TIMEOUT_MS = 500

/**
 * `run(fn)` calls `fn` straight away, or, while a press is under way anywhere
 * on the page, once that press has finished. `cancel()` drops a call still
 * waiting, and `pressTarget()` gives the node the press under way went down
 * on, or null between presses.
 *
 * For a change that moves things, like closing a toolbar when focus leaves:
 * focus leaves as a press goes down, and anything that moves before its click
 * lands takes the click away from the control that was pressed. A press
 * finishes with the click it ends in, which a tap only sends after the finger
 * lifts; once the finger lifts from a touch that turned into a scroll, since
 * moving things under a drag jumps them under the finger; with a
 * `pointercancel` otherwise; or half a second after release where no click
 * comes. `run` replaces a call still waiting, and unmount drops it. The
 * functions keep their identity across renders.
 *
 * `pressTarget()` answers what a blur alone can't: whether focus left because
 * of a press somewhere in particular, such as a toolbar button that doesn't
 * take focus, where Safari leaves it on nothing mid-click.
 *
 * @example
 * ```tsx
 * const { run } = useAfterPress()
 *
 * // Close the toolbar as focus leaves, without taking the click from whatever
 * // was pressed to move it.
 * const onBlur = (event: React.FocusEvent<HTMLDivElement>) => {
 *   if (!event.currentTarget.contains(event.relatedTarget)) {
 *     run(() => setToolbarOpen(false))
 *   }
 * }
 * ```
 */
export const useAfterPress = () => {
  const isPressingRef = useRef(false)
  const pressTargetRef = useRef<Node | null>(null)
  const waitingRef = useRef<(() => void) | undefined>(undefined)
  const timer = useTimer()

  const cancel = useCallback(() => {
    waitingRef.current = undefined
  }, [])

  const pressTarget = useCallback(() => pressTargetRef.current, [])

  const run = useCallback((fn: () => void) => {
    if (isPressingRef.current) waitingRef.current = fn
    else fn()
  }, [])

  useEffect(() => {
    const finish = () => {
      isPressingRef.current = false
      pressTargetRef.current = null
      timer.clear()
      const waiting = waitingRef.current
      waitingRef.current = undefined
      waiting?.()
    }
    // Capture, so a handler that stops the event on its way down can't hide it.
    const { listen, abort } = createListeners(document, { capture: true })
    const finger = trackFingerDown(document, { capture: true })
    // Set once a touch turns into a scroll, which then finishes as it lifts.
    let isScrolling = false
    listen('pointerdown', ({ target }) => {
      isPressingRef.current = true
      pressTargetRef.current = isNode(target) ? target : null
      isScrolling = false
      timer.clear()
    })
    listen('pointerup', () => {
      if (isPressingRef.current) timer.start(finish, NO_CLICK_TIMEOUT_MS)
    })
    listen('pointercancel', () => {
      if (finger.isDown()) isScrolling = true
      else finish()
    })
    const onLift = (e: TouchEvent) => {
      if (isScrolling && e.touches.length === 0) {
        isScrolling = false
        finish()
      }
    }
    listen('touchend', onLift)
    listen('touchcancel', onLift)
    // The next task, so the click has reached its target before anything moves.
    listen('click', () => {
      if (isPressingRef.current) timer.start(finish, 0)
    })
    // Unmounting drops a waiting call along with these, and `timer` clears its
    // own timeout.
    return () => {
      finger.abort()
      abort()
    }
  }, [timer])

  return useMemo(
    () => ({ run, cancel, pressTarget }),
    [run, cancel, pressTarget]
  )
}
