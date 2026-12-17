/**
 * @fileoverview Hook that closes the on-screen keyboard once a drag scrolls
 * what's behind it, as native forms do.
 */

import { useEffect } from 'react'

import { blurFocusedTextInput, createListeners, isTextEntry } from './utils'

/**
 * While `enabled`, a drag that scrolls something inside `ref`'s element
 * leaves the text field focused in it, closing the keyboard, and moves focus
 * onto that element.
 *
 * It goes by the scroll rather than the finger's movement, wherever the drag
 * started, the field included. So a touch that scrolls nothing, like a long
 * press moving the caret, keeps the keyboard, as does a drag that only
 * scrolls the field's own text, or something outside the element, like a
 * popover's list portalled out of it. Give the element a `tabIndex` so it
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
    let isFingerDown = false
    const onTouch = (e: TouchEvent) => {
      isFingerDown = e.touches.length > 0
    }
    listen('touchstart', onTouch)
    listen('touchend', onTouch)
    listen('touchcancel', onTouch)
    listen('scroll', ({ target }) => {
      // Only a scroll the finger is making: not momentum after it lifts, nor
      // one made from script.
      if (!isFingerDown) return
      const el = ref.current
      const field = document.activeElement
      if (!(el && isTextEntry(field) && el.contains(field))) return
      if (!(target instanceof Node && el.contains(target))) return
      // The field's own text scrolling.
      if (field.contains(target)) return
      blurFocusedTextInput(el)
    })
    return abort
  }, [ref, enabled])
}
