/**
 * @fileoverview Hook that tells whether a phone's on-screen keyboard is open.
 */

import { useEffect, useState } from 'react'

import { useVisualViewportListener } from './useVisualViewportListener'
import { isKeyboardClosing } from './utils'

/**
 * How much of the screen the visible part has to lose before it counts as a
 * keyboard, rather than a browser's toolbar sliding in or out.
 */
const KEYBOARD_MIN_HEIGHT_PX = 150

/** Whether the visible part of the screen is short enough to mean a keyboard. */
const getIsKeyboardOpen = () => {
  const viewport = window.visualViewport
  if (!viewport) return false
  // The page's own height, which the keyboard doesn't shrink. Zooming in
  // shrinks the visible height too, so it's measured unzoomed.
  const pageHeight = document.documentElement.clientHeight
  return pageHeight - viewport.height * viewport.scale > KEYBOARD_MIN_HEIGHT_PX
}

/**
 * Whether the on-screen keyboard is open, judged by how much of the screen it
 * hides, and kept current as it opens and closes.
 *
 * Turns `false` as soon as focus leaves typing, as the keyboard starts to
 * close, rather than once it has finished sliding away. Always `false` without
 * a visual viewport, and on a desktop, which has no on-screen keyboard to hide
 * anything.
 *
 * @example
 * ```tsx
 * const isKeyboardOpen = useIsKeyboardOpen()
 *
 * // Out of the way while there's little room left above the keyboard.
 * return <footer hidden={isKeyboardOpen}>{actions}</footer>
 * ```
 */
export const useIsKeyboardOpen = () => {
  const [isOpen, setIsOpen] = useState(getIsKeyboardOpen)
  useVisualViewportListener('resize', () => setIsOpen(getIsKeyboardOpen()))

  useEffect(() => {
    const onFocusOut = (event: FocusEvent) => {
      if (isKeyboardClosing(event)) setIsOpen(false)
    }
    document.addEventListener('focusout', onFocusOut)
    return () => document.removeEventListener('focusout', onFocusOut)
  }, [])

  return isOpen
}
