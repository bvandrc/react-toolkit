/**
 * @fileoverview Hook that closes the on-screen keyboard once a drag scrolls
 * what's behind it, as native forms do.
 */

import { useEffect } from 'react'

import {
  blurFocusedTextInput,
  createListeners,
  isTextEntry,
  trackFingerDown,
  trackTap,
} from './utils'

/**
 * How long a finger can rest before moving and still be scrolling. A browser
 * takes a finger held about this long as a long press, which moves the caret
 * or a selection rather than scrolling.
 */
const SCROLL_START_MAX_MS = 300

/**
 * While `enabled`, a drag that scrolls something inside `ref`'s element
 * leaves the text field focused in it, closing the keyboard, and moves focus
 * onto that element.
 *
 * It goes by the scroll rather than the finger's movement, wherever the drag
 * started, the field included. So a touch that scrolls nothing keeps the
 * keyboard, as does a drag that only scrolls the field's own text, or
 * something outside the element, like a popover's list portalled out of it.
 * So does a finger that rests before it moves, as a long press does to move
 * the caret or a selection, even once the browser scrolls to follow it. Give the element a `tabIndex` so it
 * can take focus.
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
    if (!enabled) return

    // Watched on the document, with the element read as each scroll comes,
    // since a portal (Radix's included) can attach it after this effect runs.
    // Capture, since a scroll doesn't bubble. Passive: it only watches.
    const { listen, abort } = createListeners(document, {
      capture: true,
      passive: true,
    })
    const finger = trackFingerDown(document, { capture: true })
    // Whether the touch under way began moving soon enough to be a scroll,
    // rather than a long press.
    let isScrollingTouch = false
    let touchStartedAt = 0
    listen('touchstart', ({ timeStamp }) => {
      touchStartedAt = timeStamp
      isScrollingTouch = false
    })
    const tap = trackTap(document, {
      capture: true,
      onDrag: ({ timeStamp }) => {
        isScrollingTouch = timeStamp - touchStartedAt <= SCROLL_START_MAX_MS
      },
    })
    listen('scroll', ({ target }) => {
      // Only a scroll the finger is making: not momentum after it lifts, one
      // made from script, or one following a long press.
      if (!(finger.isDown() && isScrollingTouch)) return
      const el = ref.current
      const field = document.activeElement
      if (!(el && isTextEntry(field) && el.contains(field))) return
      if (!(target instanceof Node && el.contains(target))) return
      // The field's own text scrolling.
      if (field.contains(target)) return
      blurFocusedTextInput(el)
    })
    return () => {
      finger.abort()
      tap.abort()
      abort()
    }
  }, [ref, enabled])
}
