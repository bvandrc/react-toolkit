import { useRef } from 'react'
import { render, screen } from '@testing-library/react'

import { mockDocumentFonts, mockResizeObserver } from '@/test-support'
import { useIsTruncated } from '../useIsTruncated'

const T_IDS = { TEXT: 'text' } as const

/**
 * What the test DOM, which lays nothing out, measures: the element's width, and
 * how wide its text runs.
 */
const layout = { width: 200, textWidth: 100 }

const TruncatingText = () => {
  const textRef = useRef<HTMLSpanElement>(null)
  const isTruncated = useIsTruncated(textRef)
  return (
    <span ref={textRef} data-truncated={isTruncated} data-testid={T_IDS.TEXT} />
  )
}

const mockLayout = () => {
  for (const prop of ['offsetWidth', 'clientWidth'] as const) {
    vi.spyOn(HTMLElement.prototype, prop, 'get').mockImplementation(
      () => layout.width
    )
  }
  vi.spyOn(HTMLElement.prototype, 'scrollWidth', 'get').mockImplementation(() =>
    Math.max(layout.width, layout.textWidth)
  )
}

/** Whether the hook found the text cut short. */
const getIsTruncated = () =>
  screen.getByTestId(T_IDS.TEXT).dataset.truncated === 'true'

describe('useIsTruncated', () => {
  beforeEach(() => {
    Object.assign(layout, { width: 200, textWidth: 100 })
    mockLayout()
  })

  it('follows the text as the element narrows and widens', () => {
    const resize = mockResizeObserver()
    render(<TruncatingText />)
    expect(getIsTruncated()).toBe(false)

    layout.width = 50
    resize()
    expect(getIsTruncated()).toBe(true)

    layout.width = 200
    resize()
    expect(getIsTruncated()).toBe(false)
  })

  it('measures again when the text changes, without a resize', () => {
    const { rerender } = render(<TruncatingText />)
    expect(getIsTruncated()).toBe(false)

    layout.textWidth = 300
    rerender(<TruncatingText />)
    expect(getIsTruncated()).toBe(true)
  })

  it('measures again once a font loads, which changes how wide the text runs', () => {
    const loadFont = mockDocumentFonts()
    render(<TruncatingText />)

    layout.textWidth = 300
    loadFont()
    expect(getIsTruncated()).toBe(true)
  })
})
