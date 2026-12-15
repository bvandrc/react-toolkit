/**
 * @fileoverview Hook that closes the on-screen keyboard once a drag starts
 * scrolling what's behind it, as native forms do.
 */

import { useEffect } from 'react'

import {
  blurFocusedTextInput,
  clientPointOf,
  isTextEntry,
  type Point,
} from './utils'

/** How far a finger has to move before it's a drag rather than a wobbly tap. */
const DRAG_MIN_DISTANCE_PX = 10

/**
 * While `enabled`, a drag inside `ref`'s element leaves the text field focused
 * in it, closing the keyboard, and moves focus onto that element.
 *
 * A drag that starts in the field itself, like one selecting its text, keeps
 * it, as does one outside the element, like in a popover's list portalled out
 * of it. Give the element a `tabIndex` so it can take focus.
 *
 * @example
 * ```tsx
 * const sheetRef = useRef<HTMLDivElement>(null)
 * useDismissKeyboardOnDrag(sheetRef, open)
 *
 * return (
 *   <div ref={sheetRef} tabIndex={-1} className="overflow-y-auto">
 *     {fields}
 *   </div>
 * )
 * ```
 */
export const useDismissKeyboardOnDrag = (
  ref: React.RefObject<HTMLElement | null>,
  enabled: boolean
) => {
  useEffect(() => {
    const el = ref.current
    if (!(enabled && el)) return

    let start: Point | null = null

    const onTouchStart = (e: TouchEvent) => {
      // A second finger is a pinch, never a drag.
      start = e.touches.length === 1 ? clientPointOf(e) : null
    }
    const onTouchMove = (e: TouchEvent) => {
      const point = clientPointOf(e)
      if (!(start && point)) return
      if (
        Math.hypot(point.x - start.x, point.y - start.y) < DRAG_MIN_DISTANCE_PX
      )
        return
      // Once per drag, whatever it decided.
      start = null

      const field = document.activeElement
      if (!(isTextEntry(field) && el.contains(field))) return
      if (e.target instanceof Node && field.contains(e.target)) return
      blurFocusedTextInput(el)
    }

    // Passive: it only watches, so scrolling is never held up waiting on it.
    el.addEventListener('touchstart', onTouchStart, { passive: true })
    el.addEventListener('touchmove', onTouchMove, { passive: true })
    return () => {
      el.removeEventListener('touchstart', onTouchStart)
      el.removeEventListener('touchmove', onTouchMove)
    }
  }, [ref, enabled])
}
