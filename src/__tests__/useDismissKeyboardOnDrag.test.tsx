import { useRef } from 'react'
import { render, screen } from '@testing-library/react'

import { touchAndMove } from '@/test-support'
import { useDismissKeyboardOnDrag } from '../useDismissKeyboardOnDrag'

const T_IDS = {
  BOX: 'box',
}
const ROOM_TEXT = 'Room to drag in'

/** A form-like box with a field to type in, and room to drag below it. */
const DraggableBox = () => {
  const ref = useRef<HTMLDivElement>(null)
  useDismissKeyboardOnDrag(ref, true)
  return (
    <div ref={ref} tabIndex={-1} data-testid={T_IDS.BOX}>
      <input aria-label="Name" />
      <p>{ROOM_TEXT}</p>
    </div>
  )
}

/** Renders the box with its field focused, as when the keyboard is open. */
const renderTyping = () => {
  render(<DraggableBox />)
  const field = screen.getByRole('textbox')
  field.focus()
  return { field, box: screen.getByTestId(T_IDS.BOX) }
}

/** Where a drag in these cases starts. */
const FINGER = { clientX: 50, clientY: 300 }

/** A one-finger drag starting on `from`, moving `distance` px straight up. */
const dragUp = (from: Element, distance: number) =>
  touchAndMove(from, FINGER, { ...FINGER, clientY: FINGER.clientY - distance })

describe('useDismissKeyboardOnDrag', () => {
  it('leaves the field for its box once a drag gets going', () => {
    const { box } = renderTyping()

    dragUp(screen.getByText(ROOM_TEXT), 30)

    expect(box).toHaveFocus()
  })

  it('keeps the field through a tap that wobbles, or a drag that starts in it', () => {
    const { field } = renderTyping()

    dragUp(screen.getByText(ROOM_TEXT), 4)
    expect(field, 'wobble').toHaveFocus()

    // Selecting its text, say.
    dragUp(field, 30)
    expect(field, 'drag in the field').toHaveFocus()
  })
})
