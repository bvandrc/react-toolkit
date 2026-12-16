import { useRef } from 'react'
import { render, screen } from '@testing-library/react'

import { mockResizeObserver } from '@/test-support'
import { mockFonts } from '@/test-support/internal'
import { useCollapseToFit } from '../useCollapseToFit'

const T_IDS = { ROW: 'row' } as const

const FORMS = { FULL: 'full', COLLAPSED: 'collapsed' } as const

/** How wide the collapsed form runs, which always fits. */
const COLLAPSED_WIDTH = 100

/**
 * What the test DOM, which lays nothing out, measures: the row's width, and
 * how wide its full form runs.
 */
const layout = { width: 400, fullWidth: 300 }

type CollapsingRowProps = {
  isEnabled?: boolean
}

/** A row whose content is the form the hook picks. */
const CollapsingRow = ({ isEnabled }: CollapsingRowProps) => {
  const rowRef = useRef<HTMLDivElement>(null)
  const isCollapsed = useCollapseToFit({ rowRef, isEnabled })
  return (
    <div ref={rowRef} data-testid={T_IDS.ROW}>
      {isCollapsed ? FORMS.COLLAPSED : FORMS.FULL}
    </div>
  )
}

/** Measures the row as wide as set, scrolling as wide as the form it shows runs. */
const mockLayout = () => {
  for (const prop of ['offsetWidth', 'clientWidth'] as const) {
    vi.spyOn(HTMLElement.prototype, prop, 'get').mockImplementation(
      () => layout.width
    )
  }
  vi.spyOn(HTMLElement.prototype, 'scrollWidth', 'get').mockImplementation(
    function (this: HTMLElement) {
      const isFull = this.textContent === FORMS.FULL
      return Math.max(layout.width, isFull ? layout.fullWidth : COLLAPSED_WIDTH)
    }
  )
}

/** The form the hook picked. */
const getForm = () => screen.getByTestId(T_IDS.ROW).textContent

describe('useCollapseToFit', () => {
  beforeEach(() => {
    Object.assign(layout, { width: 400, fullWidth: 300 })
    mockLayout()
  })

  it('collapses only while the full form overflows the row', () => {
    const CASES = [
      // Room to spare.
      [300, FORMS.FULL],
      // Exactly as wide as the row.
      [400, FORMS.FULL],
      // Over by a pixel, which subpixel rounding can make of a fit.
      [401, FORMS.FULL],
      // The least overflow that counts.
      [402, FORMS.COLLAPSED],
      // Twice as wide as the row.
      [800, FORMS.COLLAPSED],
    ] as const
    for (const [fullWidth, expected] of CASES) {
      layout.fullWidth = fullWidth
      const { unmount } = render(<CollapsingRow />)
      expect(getForm(), `full form ${fullWidth}px wide`).toBe(expected)
      unmount()
    }
  })

  it('collapses as the row narrows, and tries the full form again each time it widens', () => {
    const resize = mockResizeObserver()
    render(<CollapsingRow />)
    expect(getForm()).toBe(FORMS.FULL)

    layout.width = 250
    resize()
    expect(getForm()).toBe(FORMS.COLLAPSED)

    // Wider, but still too narrow, so the try collapses again.
    layout.width = 280
    resize()
    expect(getForm()).toBe(FORMS.COLLAPSED)

    layout.width = 320
    resize()
    expect(getForm()).toBe(FORMS.FULL)
  })

  it('collapses when its content grows past the row, without a resize', () => {
    const { rerender } = render(<CollapsingRow />)
    expect(getForm()).toBe(FORMS.FULL)

    // Another action, say, at the same row width.
    layout.fullWidth = 500
    rerender(<CollapsingRow />)
    expect(getForm()).toBe(FORMS.COLLAPSED)
  })

  it('measures again once a font loads, which changes how wide the full form runs', () => {
    const loadFont = mockFonts()
    render(<CollapsingRow />)

    layout.fullWidth = 500
    loadFont()
    expect(getForm()).toBe(FORMS.COLLAPSED)

    // Collapsed, it tries the full form again in the new font.
    layout.fullWidth = 300
    loadFont()
    expect(getForm()).toBe(FORMS.FULL)
  })

  it('stays full while disabled, and measures afresh once enabled', () => {
    layout.fullWidth = 500
    const { rerender } = render(<CollapsingRow isEnabled={false} />)
    expect(getForm()).toBe(FORMS.FULL)

    rerender(<CollapsingRow />)
    expect(getForm()).toBe(FORMS.COLLAPSED)

    // Disabled while collapsed, then enabled where the full form fits.
    rerender(<CollapsingRow isEnabled={false} />)
    layout.fullWidth = 300
    rerender(<CollapsingRow />)
    expect(getForm()).toBe(FORMS.FULL)
  })
})
