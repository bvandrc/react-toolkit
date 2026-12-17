import { useRef } from 'react'
import { render, screen } from '@testing-library/react'
import type { Popover } from 'radix-ui'

import { mockResizeObserver, mockVisualViewport } from '@/test-support'
import { type PopoverSide, useKeptPopoverSide } from '../useKeptPopoverSide'

const CONTENT = 'content'

describe('useKeptPopoverSide', () => {
  /**
   * Renders content the hook watches, which shows the props it returns, and
   * returns it with a function to say where it was placed.
   */
  const renderContent = (open = true) => {
    const reportResize = mockResizeObserver()
    const viewport = mockVisualViewport({ height: 800 })
    const Content = ({ isOpen }: { isOpen: boolean }) => {
      const ref = useRef<HTMLDivElement>(null)
      const props = useKeptPopoverSide(ref, isOpen)
      return (
        <div
          ref={ref}
          data-testid={CONTENT}
          data-props={JSON.stringify(props)}
        />
      )
    }
    const { rerender } = render(<Content isOpen={open} />)
    const content = screen.getByTestId(CONTENT)
    // As Radix marks where it placed it.
    const placeOn = (side: string) => {
      content.dataset.side = side
    }
    const getProps = () => JSON.parse(content.dataset.props ?? '')
    // Its first report is it appearing, as Radix places it.
    placeOn('bottom')
    reportResize()
    return {
      reportResize,
      viewport,
      placeOn,
      getProps,
      setOpen: (isOpen: boolean) => rerender(<Content isOpen={isOpen} />),
    }
  }

  it('leaves the side to Radix until its own size changes, then keeps the side it is on', () => {
    const { reportResize, placeOn, getProps } = renderContent()
    placeOn('top')
    expect(getProps(), 'appeared').toEqual({ avoidCollisions: true })

    reportResize()

    expect(getProps(), 'resized').toEqual({
      side: 'top',
      avoidCollisions: false,
    })
  })

  it('lets Radix choose again once the room around it changes, or it closes', () => {
    const { reportResize, viewport, placeOn, getProps, setOpen } =
      renderContent()
    placeOn('top')
    reportResize()

    viewport.change({ height: 450 }, 'resize')
    expect(getProps(), 'room changed').toEqual({ avoidCollisions: true })

    reportResize()
    setOpen(false)
    expect(getProps(), 'closed').toEqual({ avoidCollisions: true })
  })

  it("names the same sides Radix's content takes", () => {
    // Checked by the type checker, so Radix adding or renaming one fails it.
    expectTypeOf<PopoverSide>().toEqualTypeOf<
      NonNullable<Popover.PopoverContentProps['side']>
    >()
  })
})
