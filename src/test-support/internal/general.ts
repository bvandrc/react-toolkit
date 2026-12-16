/**
 * @fileoverview Small helpers for the package's own tests that belong to no
 * one area; not shipped.
 */

import { act } from '@testing-library/react'
import { vi } from 'vitest'

/** Lets `ms` of fake time pass, with whatever a fired timer rendered flushed. */
export const advanceTimersBy = (ms: number) =>
  act(() => void vi.advanceTimersByTime(ms))

/** Builds an element, unattached, from `html`. */
export const buildElement = (html: string) => {
  const template = document.createElement('template')
  template.innerHTML = html
  const element = template.content.firstElementChild
  if (!element) throw new Error(`No element in ${html}`)
  return element
}
