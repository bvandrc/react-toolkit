import { useRef, useState } from 'react'
import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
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
  const renderPopover = () => {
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
    render(<FieldPopover />)
  }

  it('stays open for a press in the field that removes what it landed on', async () => {
    renderPopover()

    await userEvent.click(screen.getByTestId(T_IDS.CHIP_REMOVE_BTN))

    expect(screen.queryByTestId(T_IDS.CHIP_REMOVE_BTN)).not.toBeInTheDocument()
    expect(screen.getByTestId(T_IDS.CONTENT)).toBeInTheDocument()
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
