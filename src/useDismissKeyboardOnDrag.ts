/**
 * @fileoverview Hook that closes the on-screen keyboard once a drag starts
 * scrolling what's behind it, as native forms do.
 */

import { useEffect } from 'react'

import { blurFocusedTextInput, isTextEntry, trackTap } from './utils'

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
    if (!enabled) return

    // Watched on the document, with the element read as each drag starts,
    // since a portal (Radix's included) can attach it after this effect runs.
    const { abort } = trackTap(document, {
      capture: true,
      onDrag: (e) => {
        const el = ref.current
        const field = document.activeElement
        if (!(el && isTextEntry(field) && el.contains(field))) return
        const { target } = e
        if (!(target instanceof Node && el.contains(target))) return
        if (field.contains(target)) return
        blurFocusedTextInput(el)
      },
    })
    return abort
  }, [ref, enabled])
}
