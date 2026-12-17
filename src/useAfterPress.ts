/**
 * @fileoverview Holds a change back until the press under way has finished,
 * so a layout shift it causes can't move the pressed control out from under
 * it.
 */

import { useCallback, useEffect, useMemo, useRef } from 'react'

import { trackPress } from './utils'

/**
 * `run(fn)` calls `fn` straight away, or, while a press is under way anywhere
 * on the page, once that press has finished. `cancel()` drops a call still
 * waiting, and `pressTarget()` gives the node the press under way went down
 * on, or null between presses.
 *
 * For a change that moves things, like closing a toolbar when focus leaves:
 * focus leaves as a press goes down, and anything that moves before its click
 * lands takes the click away from the control that was pressed. A press is
 * over when `trackPress` says it is, which for a touch that turned into a
 * scroll is once the finger lifts. `run` replaces a call still waiting, and
 * unmount drops it. The functions keep their identity across renders.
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
  const pressRef = useRef<ReturnType<typeof trackPress> | null>(null)
  const waitingRef = useRef<(() => void) | undefined>(undefined)

  const cancel = useCallback(() => {
    waitingRef.current = undefined
  }, [])

  const pressTarget = useCallback(() => pressRef.current?.target() ?? null, [])

  const run = useCallback((fn: () => void) => {
    if (pressRef.current?.isPressing()) waitingRef.current = fn
    else fn()
  }, [])

  useEffect(() => {
    const press = trackPress(document, {
      capture: true,
      onEnd: () => {
        const waiting = waitingRef.current
        waitingRef.current = undefined
        waiting?.()
      },
    })
    pressRef.current = press
    // Unmounting drops a waiting call along with the listeners.
    return () => {
      press.abort()
      pressRef.current = null
      waitingRef.current = undefined
    }
  }, [])

  return useMemo(
    () => ({ run, cancel, pressTarget }),
    [run, cancel, pressTarget]
  )
}
