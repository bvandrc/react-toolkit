/**
 * @fileoverview Test helper that stands in for `document.fonts`, which
 * happy-dom and jsdom lack, for code that waits on fonts loading, like
 * `useShrinkToFit` and `useCollapseToFit`.
 */

import { act } from '@testing-library/react'
import { onTestFinished } from 'vitest'

/**
 * Stubs `document.fonts` for the current test, returning a function that
 * reports a font loaded, the way a fitting hook waits for to measure again.
 *
 * @example
 * ```ts
 * const loadFont = mockDocumentFonts()
 * render(<Title />)
 *
 * // Runs in `act` itself.
 * loadFont()
 * ```
 */
export const mockDocumentFonts = () => {
  // `ready` and `status` too, so code that reads them, like
  // `document.fonts?.ready.then(...)`, doesn't hit undefined.
  const fonts = Object.assign(new EventTarget(), {
    ready: Promise.resolve(),
    status: 'loaded',
  })
  Object.defineProperty(document, 'fonts', { value: fonts, configurable: true })
  onTestFinished(() => {
    Reflect.deleteProperty(document, 'fonts')
  })
  return () =>
    act(() => {
      fonts.dispatchEvent(new Event('loadingdone'))
    })
}
