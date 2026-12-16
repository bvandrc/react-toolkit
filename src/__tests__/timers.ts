/**
 * @fileoverview Fake-timer helpers for hooks' tests; not shipped.
 */

import { act } from '@testing-library/react'

/** Lets `ms` of fake time pass, with whatever a fired timer rendered flushed. */
export const advanceTimersBy = (ms: number) =>
  act(() => void vi.advanceTimersByTime(ms))
