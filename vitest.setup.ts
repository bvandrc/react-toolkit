/**
 * @fileoverview Runs before every test file.
 */

// Registers the matchers on `expect`, so every test has `toBeDisabled`,
// `toBeInTheDocument`, and the rest without importing them.
import '@testing-library/jest-dom/vitest'

import { cleanup } from '@testing-library/react'

// Test files share a worker's modules and its document, so whatever one test
// leaves behind reaches every case after it, in this file or the next.
afterEach(() => {
  // Testing Library registers its own unmount when first imported, which a
  // shared module graph does only for the first file a worker runs.
  cleanup()
  document.body.innerHTML = ''
  document.body.removeAttribute('style')
  // Nothing else puts the page's own scroll back.
  document.documentElement.scrollTop = 0
  localStorage.clear()
  vi.useRealTimers()
})
