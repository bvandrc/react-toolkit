/**
 * @fileoverview Hook that tells whether a phone's on-screen keyboard is open,
 * closed, or on its way closed.
 */

import { useEffect, useState } from 'react'

import { useVisualViewportListener } from './useVisualViewportListener'
import { isLeavingTextEntry, isTextEntry } from './utils'

/** Where the on-screen keyboard is: up, gone, or sliding away. */
export type KeyboardStatus = 'open' | 'closing' | 'closed'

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
 * Whether the on-screen keyboard is open, closing, or closed, judged by how
 * much of the screen it hides, and kept current as it moves.
 *
 * `'closing'` starts as soon as focus leaves typing, as the keyboard starts to
 * slide away, and ends once the visual viewport reports it gone, or when focus
 * goes back to a field first. There's no `'opening'`: focus landing in a field
 * doesn't say a keyboard is coming, since a desktop or a hardware keyboard
 * never brings one. Always `'closed'` without a visual viewport, and on a
 * desktop.
 *
 * @example
 * ```tsx
 * const keyboard = useKeyboardStatus()
 *
 * // Out of the way while there's little room left above the keyboard, and
 * // back as soon as it starts to close.
 * return <footer hidden={keyboard === 'open'}>{actions}</footer>
 * ```
 */
export const useKeyboardStatus = (): KeyboardStatus => {
  const [status, setStatus] = useState<KeyboardStatus>(() =>
    getIsKeyboardOpen() ? 'open' : 'closed'
  )
  useVisualViewportListener('resize', () => {
    const isOpen = getIsKeyboardOpen()
    // A resize partway through the slide doesn't make a closing keyboard open
    // again; only one that has gone ends it.
    setStatus((prev) => {
      if (!isOpen) return 'closed'
      return prev === 'closing' ? 'closing' : 'open'
    })
  })

  useEffect(() => {
    const onFocusOut = (event: FocusEvent) => {
      if (isLeavingTextEntry(event))
        setStatus((prev) => (prev === 'open' ? 'closing' : prev))
    }
    // Back in a field before the keyboard got away: it stays up, and no
    // resize comes to say so.
    const onFocusIn = ({ target }: FocusEvent) => {
      if (target instanceof Element && isTextEntry(target))
        setStatus((prev) => (prev === 'closing' ? 'open' : prev))
    }
    document.addEventListener('focusout', onFocusOut)
    document.addEventListener('focusin', onFocusIn)
    return () => {
      document.removeEventListener('focusout', onFocusOut)
      document.removeEventListener('focusin', onFocusIn)
    }
  }, [])

  return status
}
