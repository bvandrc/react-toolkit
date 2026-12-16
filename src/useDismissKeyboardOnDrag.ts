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
    const el = ref.current
    if (!(enabled && el)) return

    const { abort } = trackTap(el, {
      onDrag: (e) => {
        const field = document.activeElement
        if (!(isTextEntry(field) && el.contains(field))) return
        if (e.target instanceof Node && field.contains(e.target)) return
        blurFocusedTextInput(el)
      },
    })
    return abort
  }, [ref, enabled])
}
