/**
 * @fileoverview Hook that tells whether a finger is on the screen.
 */

import { useCallback, useEffect, useRef } from 'react'

import { trackFingerDown } from './utils'

/**
 * A function that tells whether any finger is down on the page right now.
 *
 * For a handler that should act differently mid-drag, like a blur a drag
 * closing the keyboard caused. It reads the moment it's called, and keeps its
 * identity across renders.
 *
 * @example
 * ```tsx
 * const isFingerDown = useIsFingerDown()
 *
 * const onBlur = () => {
 *   if (isFingerDown()) return
 *   restoreScroll()
 * }
 * ```
 */
export const useIsFingerDown = () => {
  const fingerRef = useRef<ReturnType<typeof trackFingerDown> | null>(null)

  useEffect(() => {
    // Capture, so a handler that stops the touch on its way down can't hide it.
    const finger = trackFingerDown(document, { capture: true })
    fingerRef.current = finger
    return () => {
      finger.abort()
      fingerRef.current = null
    }
  }, [])

  return useCallback(() => !!fingerRef.current?.isDown(), [])
}
