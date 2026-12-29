import { act, cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Tooltip } from 'radix-ui'

import { useTooltipPressToggle } from '../useTooltipPressToggle'

const HINT = 'All subtasks must be completed first.'
const HOVER_DELAY_MS = 50

/** A real Radix tooltip, since what's under test is how the hook's handlers and Radix's own fit together. */
const HintTooltip = () => {
  const { rootProps, triggerProps } = useTooltipPressToggle()
  return (
    <Tooltip.Root {...rootProps}>
      <Tooltip.Trigger aria-label="More info" {...triggerProps} />
      <Tooltip.Portal>
        <Tooltip.Content>{HINT}</Tooltip.Content>
      </Tooltip.Portal>
    </Tooltip.Root>
  )
}

/** Renders the tooltip and returns its trigger. */
const renderTooltip = () => {
  render(
    <Tooltip.Provider delayDuration={HOVER_DELAY_MS} skipDelayDuration={0}>
      <HintTooltip />
    </Tooltip.Provider>
  )
  return screen.getByRole('button')
}

const queryTooltip = () => screen.queryByRole('tooltip')

describe('useTooltipPressToggle', () => {
  // Radix's hover delay runs on a timer, so real ones would let a slow machine
  // decide whether it ends mid-click.
  beforeEach(() => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
  })

  const passHoverDelay = () =>
    act(() => void vi.advanceTimersByTime(HOVER_DELAY_MS * 2))

  it('toggles on a tap or a mouse click', async () => {
    const user = userEvent.setup({ delay: null })
    for (const [input, press] of [
      ['tap', (target: Element) => user.pointer({ keys: '[TouchA]', target })],
      ['click', (target: Element) => user.click(target)],
    ] as const) {
      const trigger = renderTooltip()

      await press(trigger)
      expect(queryTooltip(), `opens on a ${input}`).toBeInTheDocument()
      await press(trigger)
      expect(queryTooltip(), `closes on a ${input}`).not.toBeInTheDocument()

      // Unmounted here rather than between cases, so each input starts fresh.
      cleanup()
    }
  })

  it('closes on a second click, after a first one made before the hover delay was up', async () => {
    const user = userEvent.setup({ delay: null })
    const trigger = renderTooltip()

    await user.click(trigger)
    passHoverDelay()
    expect(queryTooltip(), 'opens on the first').toBeInTheDocument()

    await user.click(trigger)
    expect(queryTooltip(), 'closes on the second').not.toBeInTheDocument()
  })

  it('keeps open what hover opened on the first click, and closes it on the next', async () => {
    const user = userEvent.setup({ delay: null })
    const trigger = renderTooltip()

    await user.hover(trigger)
    passHoverDelay()
    expect(queryTooltip(), 'opens on hover').toBeInTheDocument()

    await user.click(trigger)
    expect(queryTooltip(), 'stays open on the first').toBeInTheDocument()
    await user.click(trigger)
    expect(queryTooltip(), 'closes on the next').not.toBeInTheDocument()
  })

  it('keeps open what keyboard focus opened on the first Enter, and closes it on the next', async () => {
    const user = userEvent.setup({ delay: null })
    renderTooltip()

    await user.tab()
    expect(await screen.findByRole('tooltip')).toBeInTheDocument()

    await user.keyboard('{Enter}')
    expect(queryTooltip(), 'stays open on the first').toBeInTheDocument()
    await user.keyboard('{Enter}')
    expect(queryTooltip(), 'closes on the next').not.toBeInTheDocument()
  })

  it('still closes on Escape after a click opened it', async () => {
    // Only the close Radix asks for during the click is ignored.
    const user = userEvent.setup({ delay: null })
    const trigger = renderTooltip()

    await user.click(trigger)
    expect(queryTooltip()).toBeInTheDocument()
    await user.keyboard('{Escape}')

    expect(queryTooltip()).not.toBeInTheDocument()
  })
})
