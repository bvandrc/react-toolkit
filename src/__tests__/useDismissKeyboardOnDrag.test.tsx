import { useEffect, useRef, useState } from 'react'
import { createEvent, fireEvent, render, screen } from '@testing-library/react'

import { buildTouchAt, touchAndMove } from '@/test-support'
import { useDismissKeyboardOnDrag } from '../useDismissKeyboardOnDrag'

const T_IDS = {
  BOX: 'box',
  SCROLL_AREA: 'scroll-area',
}

/** A form-like box whose scroll area holds a field to type in. */
const DraggableBox = () => {
  const ref = useRef<HTMLDivElement>(null)
  useDismissKeyboardOnDrag(ref, true)
  return (
    <div ref={ref} tabIndex={-1} data-testid={T_IDS.BOX}>
      <div data-testid={T_IDS.SCROLL_AREA}>
        <textarea aria-label="Notes" />
      </div>
    </div>
  )
}

/** The box shown a render late, the way a portal attaches what it holds. */
const LateBox = () => {
  const [isShown, setIsShown] = useState(false)
  useEffect(() => setIsShown(true), [])
  const ref = useRef<HTMLDivElement>(null)
  useDismissKeyboardOnDrag(ref, true)
  return isShown ? (
    <div ref={ref} tabIndex={-1} data-testid={T_IDS.BOX}>
      <div data-testid={T_IDS.SCROLL_AREA}>
        <textarea aria-label="Notes" />
      </div>
    </div>
  ) : null
}

/** Renders a box with its field focused, as when the keyboard is open. */
const renderTyping = (box: React.ReactElement = <DraggableBox />) => {
  render(box)
  const field = screen.getByRole('textbox')
  field.focus()
  return {
    field,
    box: screen.getByTestId(T_IDS.BOX),
    scrollArea: screen.getByTestId(T_IDS.SCROLL_AREA),
  }
}

/** A finger put down on `target` and moved up, still down. */
const dragOn = (target: Element) =>
  touchAndMove(
    target,
    { clientX: 50, clientY: 300 },
    { clientX: 50, clientY: 270 }
  )

/** A finger put down on `target` and held `restMs` before moving up, as a long press moving the caret is. */
const longPressAndMove = (target: Element, restMs: number) => {
  const touchStart = createEvent.touchStart(
    target,
    buildTouchAt({ clientX: 50, clientY: 300 })
  )
  const touchMove = createEvent.touchMove(
    target,
    buildTouchAt({ clientX: 50, clientY: 270 })
  )
  // A test DOM stamps both with the same moment, where a browser's are apart.
  Object.defineProperty(touchMove, 'timeStamp', {
    value: touchStart.timeStamp + restMs,
  })
  fireEvent(target, touchStart)
  fireEvent(target, touchMove)
}

describe('useDismissKeyboardOnDrag', () => {
  it('leaves the field for its box once a drag scrolls it', () => {
    const { box, scrollArea } = renderTyping()

    dragOn(scrollArea)
    fireEvent.scroll(scrollArea)

    expect(box).toHaveFocus()
  })

  it('counts a drag that starts in the field, once it scrolls the box', () => {
    const { field, box, scrollArea } = renderTyping()

    dragOn(field)
    fireEvent.scroll(scrollArea)

    expect(box).toHaveFocus()
  })

  it('works on a box that attaches after the hook first runs, as in a portal', () => {
    const { box, scrollArea } = renderTyping(<LateBox />)

    dragOn(scrollArea)
    fireEvent.scroll(scrollArea)

    expect(box).toHaveFocus()
  })

  it('keeps the field through a touch that scrolls nothing, like a long press moving the caret', () => {
    const { field } = renderTyping()

    dragOn(field)

    expect(field).toHaveFocus()
  })

  it("keeps the field through a drag that only scrolls the field's own text", () => {
    const { field } = renderTyping()

    dragOn(field)
    fireEvent.scroll(field)

    expect(field).toHaveFocus()
  })

  it('keeps the field through a scroll outside the box, like in a list portalled out of it', () => {
    const { field } = renderTyping()
    const outside = document.body.appendChild(document.createElement('div'))

    dragOn(outside)
    fireEvent.scroll(outside)

    expect(field).toHaveFocus()
  })

  it('keeps the field through a long press whose drag the box scrolls to follow, as moving the caret does', () => {
    const { field, scrollArea } = renderTyping()

    longPressAndMove(field, 500)
    fireEvent.scroll(scrollArea)

    expect(field).toHaveFocus()
  })

  it('keeps the field through a scroll with no finger down, like momentum after it lifts', () => {
    const { field, scrollArea } = renderTyping()

    dragOn(scrollArea)
    fireEvent.touchEnd(scrollArea, { touches: [] })
    fireEvent.scroll(scrollArea)

    expect(field).toHaveFocus()
  })
})
