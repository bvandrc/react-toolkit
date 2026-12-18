/**
 * @fileoverview Where a phone's on-screen keyboard is, judged from the visual
 * viewport and where focus goes.
 */

import { isLeavingTextEntry, opensKeyboard } from './input'
import { createListeners } from './listeners'

/** Where the on-screen keyboard is: up, gone, or sliding away. */
export type KeyboardStatus = 'open' | 'closing' | 'closed'

/**
 * How much of the screen the visible part has to lose before it counts as a
 * keyboard, rather than a browser's toolbar sliding in or out.
 */
const KEYBOARD_MIN_HEIGHT_PX = 150

/**
 * Whether the visible part of the screen is short enough to mean an on-screen
 * keyboard is up. Always false without a visual viewport.
 */
export const isKeyboardOpen = () => {
  const viewport = window.visualViewport
  if (!viewport) return false
  // The page's own height, which the keyboard doesn't shrink. Zooming in
  // shrinks the visible height too, so it's measured unzoomed.
  const pageHeight = document.documentElement.clientHeight
  return pageHeight - viewport.height * viewport.scale > KEYBOARD_MIN_HEIGHT_PX
}

/**
 * Watches where focus goes, telling where the on-screen keyboard is through
 * `status()`, and calling `onChange` as focus moves it.
 *
 * `'closing'` starts as soon as focus leaves typing, as the keyboard starts to
 * slide away, and lasts until the keyboard is gone, or until focus goes back
 * to a field first, which keeps it up. `status()` reads the viewport as it's
 * called, so it is current inside any resize listener; only focus changes
 * call `onChange`. The listeners capture on the document, so `onChange` runs
 * before a field's own focus handlers. `abort` takes them off.
 *
 * @example
 * ```ts
 * const keyboard = trackKeyboard({ onChange: layOut })
 * visualViewport.addEventListener('resize', layOut)
 * function layOut() {
 *   sheet.hidden = keyboard.status() === 'open'
 * }
 * ```
 */
export const trackKeyboard = ({
  onChange,
}: {
  onChange?: (status: KeyboardStatus) => void
} = {}) => {
  // Set as focus leaves typing with the keyboard up, until it's gone.
  let isLeaving = false
  const status = (): KeyboardStatus => {
    if (!isKeyboardOpen()) {
      isLeaving = false
      return 'closed'
    }
    return isLeaving ? 'closing' : 'open'
  }

  const { listen, abort } = createListeners(document, { capture: true })
  listen('focusout', (event) => {
    if (!(isLeavingTextEntry(event) && status() === 'open')) return
    isLeaving = true
    onChange?.('closing')
  })
  // Back in a field before the keyboard got away: it stays up, and no resize
  // comes to say so.
  listen('focusin', ({ target }) => {
    if (!(opensKeyboard(target) && status() === 'closing')) return
    isLeaving = false
    onChange?.('open')
  })
  return { status, abort }
}
