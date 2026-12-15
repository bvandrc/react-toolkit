/**
 * @fileoverview Test helper that opens and closes a stand-in for a phone's
 * on-screen keyboard, for code that reads it off the visual viewport, like
 * `useIsKeyboardOpen`.
 */

import { vi } from 'vitest'

import { mockVisualViewport } from './mock-visual-viewport'

/** A typical phone keyboard's height, with its suggestion bar. */
const KEYBOARD_HEIGHT_PX = 350

/**
 * Stands in for a phone's page with the keyboard closed, returning `open` and
 * `close`, which resize the visual viewport the way the keyboard does, and
 * `change` for anything else that moves it, like a toolbar or zooming.
 *
 * Sets the page's height (`document.documentElement.clientHeight`), which
 * happy-dom leaves at 0, to `pageHeight`: the keyboard shrinks only the visual
 * viewport, so that gap is how it shows.
 *
 * @example
 * ```ts
 * const keyboard = mockOnScreenKeyboard()
 * render(<TaskForm />)
 *
 * // Runs in `act` itself.
 * keyboard.open()
 * expect(screen.queryByRole('button', { name: 'Save' })).toBeNull()
 * ```
 */
export const mockOnScreenKeyboard = ({
  pageHeight = window.innerHeight,
}: {
  pageHeight?: number
} = {}) => {
  vi.spyOn(document.documentElement, 'clientHeight', 'get').mockReturnValue(
    pageHeight
  )
  const viewport = mockVisualViewport({ height: pageHeight })

  return {
    open: (height = KEYBOARD_HEIGHT_PX) =>
      viewport.change({ height: pageHeight - height }, 'resize'),
    close: () => viewport.change({ height: pageHeight, scale: 1 }, 'resize'),
    change: viewport.change,
  }
}
