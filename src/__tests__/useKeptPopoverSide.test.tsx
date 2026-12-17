import { useRef } from 'react'
import { act, fireEvent, render, within } from '@testing-library/react'
import type { Popover } from 'radix-ui'

import { mockVisualViewport } from '@/test-support'
import { type PopoverSide, useKeptPopoverSide } from '../useKeptPopoverSide'

const ANCHOR = 'anchor'

describe('useKeptPopoverSide', () => {
  /**
   * Renders an anchor at `top` on an 800px screen, showing the props the hook
   * returns, with functions to move it and to open or close.
   */
  const renderAnchor = ({
    top,
    open = true,
  }: {
    top: number
    open?: boolean
  }) => {
    const viewport = mockVisualViewport({ height: 800 })
    const Anchor = ({ isOpen }: { isOpen: boolean }) => {
      const ref = useRef<HTMLInputElement>(null)
      const props = useKeptPopoverSide(ref, isOpen)
      return (
        <input
          ref={ref}
          data-testid={ANCHOR}
          data-props={JSON.stringify(props)}
        />
      )
    }
    let anchorTop = top
    const { rerender, container } = render(<Anchor isOpen={false} />)
    const anchor = within(container).getByTestId(ANCHOR)
    // A 40px field wherever the test puts it.
    anchor.getBoundingClientRect = () =>
      DOMRect.fromRect({ y: anchorTop, height: 40, width: 200 })
    const setOpen = (isOpen: boolean) => rerender(<Anchor isOpen={isOpen} />)
    if (open) setOpen(true)
    return {
      viewport,
      setOpen,
      moveTo: (nextTop: number) => {
        anchorTop = nextTop
      },
      getProps: () => JSON.parse(anchor.dataset.props ?? ''),
    }
  }

  it('opens below, unless the room there is short and there is more above', () => {
    for (const [top, side] of [
      [100, 'bottom'], // plenty below
      [400, 'bottom'], // 360px below is enough, though there's more above
      [600, 'top'], // 160px below, 600 above
      [740, 'top'], // 20px below
    ] as const) {
      const { getProps } = renderAnchor({ top })
      expect(getProps(), `at ${top}`).toEqual({ side, avoidCollisions: false })
    }
  })

  it('chooses again when the room changes, as a keyboard opening does', () => {
    const { viewport, getProps } = renderAnchor({ top: 300 })
    expect(getProps().side, 'keyboard down').toBe('bottom')

    viewport.change({ height: 400 }, 'resize')

    expect(getProps().side, 'keyboard up').toBe('top')
  })

  it('chooses again when the page scrolls the anchor', () => {
    const { moveTo, getProps } = renderAnchor({ top: 300 })

    moveTo(700)
    act(() => {
      fireEvent.scroll(document.body)
    })

    expect(getProps().side).toBe('top')
  })

  it('leaves the side to Radix while closed', () => {
    const { setOpen, getProps } = renderAnchor({ top: 600 })

    setOpen(false)

    expect(getProps()).toEqual({ avoidCollisions: true })
  })

  it("names the same sides Radix's content takes", () => {
    // Checked by the type checker, so Radix adding or renaming one fails it.
    expectTypeOf<PopoverSide>().toEqualTypeOf<
      NonNullable<Popover.PopoverContentProps['side']>
    >()
  })
})
