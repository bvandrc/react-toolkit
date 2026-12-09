import { useRef, useState } from 'react'
import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Window } from 'happy-dom'
import { Popover } from 'radix-ui'

import { useInsideKeepsOpen } from '../useInsideKeepsOpen'

const T_IDS = {
  CHIP_REMOVE_BTN: 'chip-remove',
  INPUT: 'input',
  CONTENT: 'content',
  CONTENT_BTN: 'content-button',
  OUTSIDE_BTN: 'outside',
} as const

describe('useInsideKeepsOpen', () => {
  /**
   * Renders an open Radix popover anchored to a field of one removable chip
   * and an input, with the hook keeping it open for the field.
   */
  const renderPopover = (container?: HTMLElement) => {
    const FieldPopover = () => {
      const [open, setOpen] = useState(true)
      const [hasChip, setHasChip] = useState(true)
      const fieldRef = useRef<HTMLDivElement>(null)
      const keepOpenInField = useInsideKeepsOpen(fieldRef)

      return (
        <>
          <Popover.Root open={open} onOpenChange={setOpen}>
            <Popover.Anchor asChild>
              <div ref={fieldRef}>
                {hasChip && (
                  <button
                    type="button"
                    data-testid={T_IDS.CHIP_REMOVE_BTN}
                    onClick={() => setHasChip(false)}
                  />
                )}
                <input data-testid={T_IDS.INPUT} />
              </div>
            </Popover.Anchor>
            <Popover.Content
              data-testid={T_IDS.CONTENT}
              onOpenAutoFocus={(e) => e.preventDefault()}
              onInteractOutside={keepOpenInField}>
              <button type="button" data-testid={T_IDS.CONTENT_BTN} />
            </Popover.Content>
          </Popover.Root>
          <button type="button" data-testid={T_IDS.OUTSIDE_BTN} />
        </>
      )
    }
    return render(<FieldPopover />, { container })
  }

  it('stays open for a press in the field that removes what it landed on', async () => {
    renderPopover()

    await userEvent.click(screen.getByTestId(T_IDS.CHIP_REMOVE_BTN))

    expect(screen.queryByTestId(T_IDS.CHIP_REMOVE_BTN)).not.toBeInTheDocument()
    expect(screen.getByTestId(T_IDS.CONTENT)).toBeInTheDocument()
  })

  it('stays open for such a press in another window', async () => {
    const otherWindow = new Window()
    onTestFinished(() => otherWindow.happyDOM.close())
    // happy-dom's own `Document` type, which is the same object at runtime.
    const otherDocument = otherWindow.document as unknown as Document
    const { getByTestId, queryByTestId, unmount } = renderPopover(
      otherDocument.body
    )
    onTestFinished(unmount)

    await userEvent
      .setup({ document: otherDocument })
      .click(getByTestId(T_IDS.CHIP_REMOVE_BTN))

    expect(queryByTestId(T_IDS.CHIP_REMOVE_BTN)).not.toBeInTheDocument()
    expect(getByTestId(T_IDS.CONTENT)).toBeInTheDocument()
  })

  it('stays open for focus moving into the field', () => {
    renderPopover()
    act(() => screen.getByTestId(T_IDS.CONTENT_BTN).focus())

    act(() => screen.getByTestId(T_IDS.INPUT).focus())

    expect(screen.getByTestId(T_IDS.CONTENT)).toBeInTheDocument()
  })

  it('closes for a press outside the field', async () => {
    renderPopover()

    await userEvent.click(screen.getByTestId(T_IDS.OUTSIDE_BTN))

    expect(screen.queryByTestId(T_IDS.CONTENT)).not.toBeInTheDocument()
  })
})
