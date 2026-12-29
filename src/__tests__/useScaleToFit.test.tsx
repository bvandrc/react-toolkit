import { useRef } from 'react'
import { render, screen } from '@testing-library/react'

import { mockResizeObserver } from '@/test-support'
import { useScaleToFit } from '../useScaleToFit'

const T_IDS = { CONTENT: 'content' } as const

/** What the test DOM, which lays nothing out, measures. */
const layout = { containerHeight: 500, contentHeight: 500 }

const Page = ({ minScale }: { minScale?: number }) => {
  const containerRef = useRef<HTMLDivElement>(null)
  const contentRef = useRef<HTMLDivElement>(null)
  const style = useScaleToFit({ containerRef, contentRef, minScale })
  return (
    <div ref={containerRef}>
      <div ref={contentRef} data-testid={T_IDS.CONTENT} style={style} />
    </div>
  )
}

const getContentStyle = () => screen.getByTestId(T_IDS.CONTENT).style

describe('useScaleToFit', () => {
  let reportResize: () => void

  beforeEach(() => {
    Object.assign(layout, { containerHeight: 500, contentHeight: 500 })
    reportResize = mockResizeObserver()
    vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockImplementation(
      () => layout.containerHeight
    )
    vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockImplementation(
      () => layout.contentHeight
    )
  })

  it('leaves content that fits alone', () => {
    render(<Page />)
    expect(getContentStyle().transform).toBe('')
  })

  it('scales taller content to fit, and takes back the height it frees', () => {
    layout.contentHeight = 1000
    render(<Page />)
    expect(getContentStyle()).toMatchObject({
      transform: 'scale(0.5)',
      marginBottom: '-500px',
    })
  })

  it('stops shrinking at the smallest scale', () => {
    layout.contentHeight = 1000
    render(<Page minScale={0.8} />)
    expect(getContentStyle()).toMatchObject({
      transform: 'scale(0.8)',
      marginBottom: '-200px',
    })
  })

  it('measures again on a resize', () => {
    render(<Page />)
    layout.containerHeight = 250
    reportResize()
    expect(getContentStyle().transform).toBe('scale(0.5)')

    layout.containerHeight = 500
    reportResize()
    expect(getContentStyle().transform).toBe('')
  })
})
