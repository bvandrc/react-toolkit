/**
 * @fileoverview Stand-in for `document.fonts`, which happy-dom lacks, for the
 * fitting hooks' tests; not shipped.
 */

import { act } from '@testing-library/react'

/** Stubs `document.fonts` for the current test, returning a function that reports a font loaded. */
export const mockFonts = () => {
  const fonts = new EventTarget()
  Object.defineProperty(document, 'fonts', { value: fonts, configurable: true })
  onTestFinished(() => {
    Reflect.deleteProperty(document, 'fonts')
  })
  return () =>
    act(() => {
      fonts.dispatchEvent(new Event('loadingdone'))
    })
}
