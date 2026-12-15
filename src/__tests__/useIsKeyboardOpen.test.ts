import { act, renderHook } from '@testing-library/react'

import { mockVisualViewport } from '@/test-support'
import { useIsKeyboardOpen } from '../useIsKeyboardOpen'

/** A phone's page height, which the keyboard doesn't change. */
const PAGE_HEIGHT = 800

/**
 * Stands in for a phone's screen with nothing covering it, returning what
 * changes the visible part of it.
 */
const mockPhoneScreen = () => {
  vi.spyOn(document.documentElement, 'clientHeight', 'get').mockReturnValue(
    PAGE_HEIGHT
  )
  return mockVisualViewport({ height: PAGE_HEIGHT })
}

describe('useIsKeyboardOpen', () => {
  it('follows the keyboard as it opens and closes', () => {
    const viewport = mockPhoneScreen()
    const { result } = renderHook(useIsKeyboardOpen)
    expect(result.current, 'before it opens').toBe(false)

    viewport.change({ height: 450 }, 'resize')
    expect(result.current, 'open').toBe(true)

    viewport.change({ height: PAGE_HEIGHT }, 'resize')
    expect(result.current, 'closed').toBe(false)
  })

  it("takes neither a browser's toolbar nor zooming in for a keyboard", () => {
    const viewport = mockPhoneScreen()
    const { result } = renderHook(useIsKeyboardOpen)

    viewport.change({ height: PAGE_HEIGHT - 60 }, 'resize')
    expect(result.current, 'toolbar').toBe(false)

    viewport.change({ height: PAGE_HEIGHT / 2, scale: 2 }, 'resize')
    expect(result.current, 'zoomed to twice the size').toBe(false)
  })

  it('reads as closed as soon as focus leaves typing, before the keyboard is gone', () => {
    const viewport = mockPhoneScreen()
    const field = document.body.appendChild(document.createElement('input'))
    const otherField = document.body.appendChild(
      document.createElement('textarea')
    )
    const button = document.body.appendChild(document.createElement('button'))
    const { result } = renderHook(useIsKeyboardOpen)
    field.focus()
    viewport.change({ height: 450 }, 'resize')

    // Still typing, so the keyboard stays.
    act(() => otherField.focus())
    expect(result.current, 'to another field').toBe(true)

    act(() => button.focus())
    expect(result.current, 'to a button').toBe(false)
  })
})
