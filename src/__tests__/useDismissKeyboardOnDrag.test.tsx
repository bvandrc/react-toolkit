import { useEffect, useRef, useState } from 'react'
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

/** The box shown a render late, the way a portal attaches what it holds. */
const LateBox = () => {
  const ref = useRef<HTMLDivElement>(null)
  useDismissKeyboardOnDrag(ref, true)
  const [isShown, setIsShown] = useState(false)
  useEffect(() => setIsShown(true), [])
  return isShown ? (
    <div ref={ref} tabIndex={-1} data-testid={T_IDS.BOX}>
      <input aria-label="Name" />
      <p>{ROOM_TEXT}</p>
    </div>
  ) : null
}

/** Renders a box with its field focused, as when the keyboard is open. */
const renderTyping = (box: React.ReactElement = <DraggableBox />) => {
  render(box)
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

  it('works on a box that attaches after the hook first runs, as in a portal', () => {
    const { box } = renderTyping(<LateBox />)

    dragUp(screen.getByText(ROOM_TEXT), 30)

    expect(box).toHaveFocus()
  })

  it('keeps the field through a drag that starts in it, like one selecting its text', () => {
    const { field } = renderTyping()

    dragUp(field, 30)

    expect(field).toHaveFocus()
  })

  it('keeps the field through a drag outside the box, like in a list portalled out of it', () => {
    const { field } = renderTyping()
    const outside = document.createElement('div')
    document.body.append(outside)

    dragUp(outside, 30)

    expect(field).toHaveFocus()
  })
})
