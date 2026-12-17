/**
 * @fileoverview Test helper that stands in for `ResizeObserver`, which
 * happy-dom provides but never fires.
 */

import { act } from '@testing-library/react'
import { vi } from 'vitest'

/**
 * Stubs the global `ResizeObserver`, returning a function that reports a
 * resize to every observer still connected.
 *
 * @example
 * ```ts
 * const reportResize = mockResizeObserver()
 * renderEditor()
 *
 * act(() => reportResize())
 * ```
 */
export const mockResizeObserver = () => {
  const connected = new Set<MockResizeObserver>()
  class MockResizeObserver implements ResizeObserver {
    readonly #callback: ResizeObserverCallback
    constructor(callback: ResizeObserverCallback) {
      this.#callback = callback
    }
    observe() {
      connected.add(this)
    }
    unobserve() {
      connected.delete(this)
    }
    disconnect() {
      connected.delete(this)
    }
    report() {
      // No entries, which a library destructuring them still reads.
      this.#callback([], this)
    }
  }
  vi.stubGlobal('ResizeObserver', MockResizeObserver)
  return () =>
    act(() => {
      for (const observer of connected) observer.report()
    })
}
