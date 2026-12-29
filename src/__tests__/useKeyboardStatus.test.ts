import { act, renderHook } from '@testing-library/react'

import { mockOnScreenKeyboard } from '@/test-support'
import { useKeyboardStatus } from '../useKeyboardStatus'

/** A phone's page height, which the keyboard doesn't change. */
const PAGE_HEIGHT = 800

/** Renders the hook on a phone with a field typed in and the keyboard up, plus a textarea and a button to move focus to. */
const renderTyping = () => {
  const keyboard = mockOnScreenKeyboard({ pageHeight: PAGE_HEIGHT })
  const field = document.body.appendChild(document.createElement('input'))
  const otherField = document.body.appendChild(
    document.createElement('textarea')
  )
  const button = document.body.appendChild(document.createElement('button'))
  const { result } = renderHook(useKeyboardStatus)
  field.focus()
  keyboard.open()
  return { keyboard, result, field, otherField, button }
}

describe('useKeyboardStatus', () => {
  it('follows the keyboard as it opens and closes', () => {
    const keyboard = mockOnScreenKeyboard({ pageHeight: PAGE_HEIGHT })
    const { result } = renderHook(useKeyboardStatus)
    expect(result.current, 'before it opens').toBe('closed')

    keyboard.open()
    expect(result.current, 'open').toBe('open')

    keyboard.close()
    expect(result.current, 'closed').toBe('closed')
  })

  it("takes neither a browser's toolbar nor zooming in for a keyboard", () => {
    const keyboard = mockOnScreenKeyboard({ pageHeight: PAGE_HEIGHT })
    const { result } = renderHook(useKeyboardStatus)

    keyboard.change({ height: PAGE_HEIGHT - 60 }, 'resize')
    expect(result.current, 'toolbar').toBe('closed')

    keyboard.change({ height: PAGE_HEIGHT / 2, scale: 2 }, 'resize')
    expect(result.current, 'zoomed to twice the size').toBe('closed')
  })

  it('reads as closing as soon as focus leaves typing, until the keyboard is gone', () => {
    const { keyboard, result, otherField, button } = renderTyping()

    // Still typing, so the keyboard stays.
    act(() => otherField.focus())
    expect(result.current, 'to another field').toBe('open')

    act(() => button.focus())
    expect(result.current, 'to a button').toBe('closing')

    keyboard.open(200)
    expect(result.current, 'partway down').toBe('closing')

    keyboard.close()
    expect(result.current, 'gone').toBe('closed')
  })

  it('reads as open again when focus goes back to a field before the keyboard is gone', () => {
    const { result, field, button } = renderTyping()

    act(() => button.focus())
    act(() => field.focus())

    expect(result.current).toBe('open')
  })
})
