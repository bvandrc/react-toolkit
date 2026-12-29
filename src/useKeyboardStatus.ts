/**
 * @fileoverview Hook that tells whether a phone's on-screen keyboard is open,
 * closed, or on its way closed.
 */

import { useEffect, useRef, useState } from 'react'

import { useVisualViewportListener } from './useVisualViewportListener'
import { isKeyboardOpen, type KeyboardStatus, trackKeyboard } from './utils'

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
    isKeyboardOpen() ? 'open' : 'closed'
  )
  const keyboardRef = useRef<ReturnType<typeof trackKeyboard> | null>(null)

  useVisualViewportListener('resize', () => {
    const keyboard = keyboardRef.current
    if (keyboard) setStatus(keyboard.status())
  })

  useEffect(() => {
    const keyboard = trackKeyboard({ onChange: setStatus })
    keyboardRef.current = keyboard
    return () => {
      keyboard.abort()
      keyboardRef.current = null
    }
  }, [])

  return status
}
