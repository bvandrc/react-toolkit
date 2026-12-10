import { render, screen } from '@testing-library/react'

import { mockScrollLayout, mockVisualViewport } from '@/test-support'
import {
  findScrollableAncestor,
  getContentHeight,
  getRoomAround,
  getTargetScrollTop,
  getVisibleBounds,
  isInView,
} from '../layout'
import {
  createElementAt,
  createScrollContainer,
  VIEWPORT_HEIGHT,
} from './layout-fixtures'

describe('findScrollableAncestor', () => {
  const TEXT = { TARGET: 'Target' }
  const T_IDS = {
    NEAREST: 'nearest',
    OUTER: 'outer',
  } as const

  /**
   * Renders the target three ancestors deep, the middle and outer ones with
   * `overflowY` and the one around the target never scrolling.
   */
  const renderNested = ({
    overflowY,
  }: Pick<React.CSSProperties, 'overflowY'>) => {
    render(
      <div data-testid={T_IDS.OUTER} style={{ overflowY }}>
        <div data-testid={T_IDS.NEAREST} style={{ overflowY }}>
          <div style={{ overflowY: 'hidden' }}>
            <span>{TEXT.TARGET}</span>
          </div>
        </div>
      </div>
    )
    return screen.getByText(TEXT.TARGET)
  }

  it('finds the nearest ancestor that scrolls', () => {
    for (const overflowY of ['auto', 'scroll'] as const) {
      const target = renderNested({ overflowY })

      expect(findScrollableAncestor(target), overflowY).toBe(
        screen.getByTestId(T_IDS.NEAREST)
      )
      document.body.innerHTML = ''
    }
  })

  it('looks past the node itself', () => {
    // The node is what gets scrolled into view, not where it scrolls.
    render(
      <div data-testid={T_IDS.NEAREST} style={{ overflowY: 'auto' }}>
        <div style={{ overflowY: 'auto' }}>{TEXT.TARGET}</div>
      </div>
    )

    expect(findScrollableAncestor(screen.getByText(TEXT.TARGET))).toBe(
      screen.getByTestId(T_IDS.NEAREST)
    )
  })

  it('falls back to the document when nothing above scrolls', () => {
    const target = renderNested({ overflowY: 'visible' })

    expect(findScrollableAncestor(target)).toBe(
      document.scrollingElement ?? document.documentElement
    )
  })

  it("stops at a fixed layer, which a scroll container outside it doesn't move", () => {
    const CASES = [
      // A dialog rendered in place rather than portaled to the body.
      [
        'an ancestor',
        <div key="dialog" style={{ position: 'fixed' }}>
          <span>{TEXT.TARGET}</span>
        </div>,
      ],
      // The node is skipped as its own scroll container, but not as a layer.
      [
        'the node itself',
        <span key="dialog" style={{ position: 'fixed' }}>
          {TEXT.TARGET}
        </span>,
      ],
    ] as const
    for (const [fixed, dialog] of CASES) {
      render(<div style={{ overflowY: 'auto' }}>{dialog}</div>)

      expect(findScrollableAncestor(screen.getByText(TEXT.TARGET)), fixed).toBe(
        document.scrollingElement ?? document.documentElement
      )
      document.body.innerHTML = ''
    }
  })

  it('finds a scroll container on the fixed layer, which does move the node', () => {
    const CASES = [
      // A scroll container between the fixed layer and the node.
      [
        "a dialog's scrolling body",
        <div key="dialog" style={{ position: 'fixed' }}>
          <div data-testid={T_IDS.NEAREST} style={{ overflowY: 'auto' }}>
            <span>{TEXT.TARGET}</span>
          </div>
        </div>,
      ],
      // The fixed element is itself the scroll container.
      [
        'a dialog that scrolls itself',
        <div
          data-testid={T_IDS.NEAREST}
          key="dialog"
          style={{ position: 'fixed', overflowY: 'auto' }}>
          <span>{TEXT.TARGET}</span>
        </div>,
      ],
    ] as const
    for (const [container, dialog] of CASES) {
      render(<div style={{ overflowY: 'auto' }}>{dialog}</div>)

      expect(
        findScrollableAncestor(screen.getByText(TEXT.TARGET)),
        container
      ).toBe(screen.getByTestId(T_IDS.NEAREST))
      document.body.innerHTML = ''
    }
  })
  it('finds a scroll container around an ancestor that a fixed layer is laid out against', () => {
    // Each makes its element what a fixed descendant is laid out against, in
    // place of the viewport.
    const STYLES = [
      { transform: 'translateX(0)' },
      { filter: 'blur(0)' },
      { contain: 'paint' },
      // Among other properties, as `will-change` lists them.
      { willChange: 'opacity, transform' },
    ] satisfies React.CSSProperties[]
    for (const style of STYLES) {
      render(
        <div data-testid={T_IDS.NEAREST} style={{ overflowY: 'auto' }}>
          <div style={style}>
            <div style={{ position: 'fixed' }}>
              <span>{TEXT.TARGET}</span>
            </div>
          </div>
        </div>
      )

      expect(
        findScrollableAncestor(screen.getByText(TEXT.TARGET)),
        JSON.stringify(style)
      ).toBe(screen.getByTestId(T_IDS.NEAREST))
      document.body.innerHTML = ''
    }
  })
})

/** Sets the page's own scroll padding for one case, as a sticky header would. */
const setPageScrollPadding = (padding: Partial<CSSStyleDeclaration>) => {
  const { style } = document.documentElement
  Object.assign(style, padding)
  // The setup clears the body's style after each case, but not the root's.
  onTestFinished(() => {
    style.removeProperty('scroll-padding-top')
    style.removeProperty('scroll-padding-bottom')
  })
}

describe('getVisibleBounds', () => {
  it("leaves out a scroll container's scroll padding, in px or as a share of its height", () => {
    const CASES = [
      ['none', { scrollPaddingTop: '', scrollPaddingBottom: '' }, 200, 400],
      [
        'px',
        { scrollPaddingTop: '48px', scrollPaddingBottom: '8px' },
        248,
        392,
      ],
      // Of its 200px height.
      ['%', { scrollPaddingTop: '10%', scrollPaddingBottom: '5%' }, 220, 390],
    ] as const
    for (const [unit, padding, top, bottom] of CASES) {
      const container = document.createElement('div')
      Object.assign(container.style, padding)
      // Attached, since the test DOM computes no style for a detached one.
      document.body.append(container)
      vi.spyOn(container, 'getBoundingClientRect').mockReturnValue(
        DOMRect.fromRect({ y: 200, height: 200 })
      )
      vi.spyOn(container, 'clientHeight', 'get').mockReturnValue(200)

      expect(getVisibleBounds(container), unit).toEqual({ top, bottom })
    }
  })

  it("leaves out the page's scroll padding from the window", () => {
    vi.stubGlobal('innerHeight', 600)
    setPageScrollPadding({ scrollPaddingTop: '48px' })

    expect(getVisibleBounds(document.documentElement)).toEqual({
      top: 48,
      bottom: 600,
    })
  })

  it('leaves out what the keyboard covers, which shrinks only the visual viewport', () => {
    vi.stubGlobal('innerHeight', 600)
    // Scrolled 20px down the page, with a keyboard covering all but 300px.
    mockVisualViewport({ offsetTop: 20, height: 300 })
    const container = document.createElement('div')
    document.body.append(container)
    vi.spyOn(container, 'getBoundingClientRect').mockReturnValue(
      DOMRect.fromRect({ y: 200, height: 200 })
    )
    vi.spyOn(container, 'clientHeight', 'get').mockReturnValue(200)

    // Only the bottom moves: the tops are where they'd be without a keyboard.
    expect(getVisibleBounds(container), 'container').toEqual({
      top: 200,
      bottom: 320,
    })
    expect(getVisibleBounds(document.documentElement), 'window').toEqual({
      top: 0,
      bottom: 320,
    })
  })

  it('leaves a scroll container that ends above the keyboard as it is', () => {
    mockVisualViewport({ height: 500 })
    const container = document.createElement('div')
    document.body.append(container)
    vi.spyOn(container, 'getBoundingClientRect').mockReturnValue(
      DOMRect.fromRect({ y: 200, height: 200 })
    )
    vi.spyOn(container, 'clientHeight', 'get').mockReturnValue(200)

    expect(getVisibleBounds(container)).toEqual({ top: 200, bottom: 400 })
  })
})

describe('getTargetScrollTop', () => {
  /** How much of the scroll container shows at once. */
  const VISIBLE_HEIGHT = 200

  /**
   * An element `top` below its scroll container's content top and `height`
   * tall, with the container scrolled to `scrollTop`.
   */
  const createElInScrollParent = ({
    top,
    height,
    scrollTop = 0,
  }: {
    top: number
    height: number
    scrollTop?: number
  }) => {
    const scrollParent = document.createElement('div')
    scrollParent.style.overflowY = 'auto'
    const el = document.createElement('div')
    scrollParent.appendChild(el)
    document.body.appendChild(scrollParent)
    scrollParent.scrollTop = scrollTop
    mockScrollLayout(scrollParent, el, {
      top,
      height,
      visibleHeight: VISIBLE_HEIGHT,
    })
    return { el, scrollParent }
  }

  it('measures against the nearest scrollable ancestor when given none', () => {
    const { el } = createElInScrollParent({
      top: 150,
      height: 100,
      scrollTop: 20,
    })

    // Only the stubbed ancestor gives 50 from scrollTop 20: the document
    // measures nothing under happy-dom.
    expect(getTargetScrollTop(el, 'nearest')).toBe(50)
  })

  it('aligns the top with start, even when already fully visible', () => {
    const { el, scrollParent } = createElInScrollParent({
      top: 50,
      height: 100,
    })

    expect(getTargetScrollTop(el, 'start', scrollParent)).toBe(50)
  })

  it('centers the element with center, even when already fully visible', () => {
    const { el, scrollParent } = createElInScrollParent({
      top: 250,
      height: 100,
      scrollTop: 100,
    })

    // Its middle, 300 down, sits half the 200px visible height below 200.
    expect(getTargetScrollTop(el, 'center', scrollParent)).toBe(200)
  })

  it('centers the element below its scroll padding with center', () => {
    const { el, scrollParent } = createElInScrollParent({
      top: 250,
      height: 100,
      scrollTop: 100,
    })
    // A 40px sticky header, leaving 160px visible below it.
    scrollParent.style.scrollPaddingTop = '40px'

    // Its middle, 300 down, sits half that 160px below the header's 40px.
    expect(getTargetScrollTop(el, 'center', scrollParent)).toBe(180)
  })

  it('aligns the top with center when too tall to fit', () => {
    // Centering would scroll its top out of view.
    const { el, scrollParent } = createElInScrollParent({
      top: 50,
      height: VISIBLE_HEIGHT + 100,
    })

    expect(getTargetScrollTop(el, 'center', scrollParent)).toBe(50)
  })

  it('leaves a fully visible element where it is with nearest', () => {
    const { el, scrollParent } = createElInScrollParent({
      top: 50,
      height: 100,
      scrollTop: 30,
    })

    expect(getTargetScrollTop(el, 'nearest', scrollParent)).toBe(30)
  })

  it('aligns the bottom with nearest when cut off below', () => {
    const { el, scrollParent } = createElInScrollParent({
      top: 150,
      height: 100,
    })

    expect(getTargetScrollTop(el, 'nearest', scrollParent)).toBe(50)
  })

  it('aligns the top with nearest when cut off above', () => {
    const { el, scrollParent } = createElInScrollParent({
      top: 70,
      height: 100,
      scrollTop: 100,
    })

    expect(getTargetScrollTop(el, 'nearest', scrollParent)).toBe(70)
  })

  it('aligns the top with nearest when too tall to fit, wherever it was cut off', () => {
    const { el, scrollParent } = createElInScrollParent({
      top: 50,
      height: VISIBLE_HEIGHT + 100,
    })

    expect(getTargetScrollTop(el, 'nearest', scrollParent)).toBe(50)
  })

  it("leaves the page where it is for an element on a fixed layer, which the page's scroll doesn't move", () => {
    vi.stubGlobal('innerHeight', 600)
    // A field in the strip the page's padding keeps clear, in a dialog with
    // no scroll container of its own.
    setPageScrollPadding({ scrollPaddingTop: '48px' })
    const dialog = document.createElement('div')
    dialog.style.position = 'fixed'
    const field = document.createElement('input')
    dialog.append(field)
    document.body.append(dialog)
    vi.spyOn(field, 'getBoundingClientRect').mockReturnValue(
      DOMRect.fromRect({ y: 10, height: 20 })
    )
    const page = document.documentElement
    vi.spyOn(page, 'scrollTop', 'get').mockReturnValue(300)

    for (const block of ['start', 'center', 'nearest'] as const) {
      expect(getTargetScrollTop(field, block), block).toBe(300)
    }
  })

  it('scrolls the page for an element on a fixed layer inside a transformed ancestor, which the page does move', () => {
    vi.stubGlobal('innerHeight', 600)
    setPageScrollPadding({ scrollPaddingTop: '48px' })
    const card = document.createElement('div')
    card.style.transform = 'translateX(0)'
    const popover = document.createElement('div')
    popover.style.position = 'fixed'
    const field = document.createElement('input')
    popover.append(field)
    card.append(popover)
    document.body.append(card)
    vi.spyOn(field, 'getBoundingClientRect').mockReturnValue(
      DOMRect.fromRect({ y: 10, height: 20 })
    )
    const page = document.documentElement
    vi.spyOn(page, 'scrollTop', 'get').mockReturnValue(300)

    // Its top, 10px down, under the 48px the page's padding keeps clear.
    expect(getTargetScrollTop(field, 'start')).toBe(262)
  })
})

describe('getRoomAround', () => {
  /** An element from 100px to 140px down the layout viewport. */
  const createEl = () => {
    const el = document.createElement('div')
    vi.spyOn(el, 'getBoundingClientRect').mockReturnValue(
      DOMRect.fromRect({ y: 100, height: 40 })
    )
    return el
  }

  it('measures against the window without a visual viewport', () => {
    vi.stubGlobal('visualViewport', undefined)
    vi.stubGlobal('innerHeight', 600)

    expect(getRoomAround(createEl())).toEqual({ above: 100, below: 460 })
  })

  it('leaves out what the visual viewport has scrolled past or the keyboard covers', () => {
    vi.stubGlobal('innerHeight', 600)
    // Scrolled 20px down the page, with a keyboard covering all but 300px.
    mockVisualViewport({ offsetTop: 20, height: 300 })

    expect(getRoomAround(createEl())).toEqual({ above: 80, below: 180 })
  })
})

describe('getContentHeight', () => {
  it('measures inside the padding, and counts an empty one as none', () => {
    const CASES = [
      // Padded 4px above and 6px below a 48px content box.
      ['4px', '6px', 48],
      // Unset, as a DOM that doesn't lay out leaves it.
      ['', '', 58],
    ] as const
    for (const [paddingTop, paddingBottom, expected] of CASES) {
      const el = document.createElement('div')
      Object.assign(el.style, { paddingTop, paddingBottom })
      // Attached, since the test DOM computes no style for a detached one.
      document.body.append(el)
      vi.spyOn(el, 'clientHeight', 'get').mockReturnValue(58)

      expect(getContentHeight(el), `padded ${paddingTop || 'none'}`).toBe(
        expected
      )
    }
  })
})

describe('isInView', () => {
  beforeEach(() => {
    vi.stubGlobal('innerHeight', VIEWPORT_HEIGHT)
  })

  it('is true only for an element wholly inside the window and its scroll container', () => {
    const container = createScrollContainer()
    const CASES = [
      ['in the window', createElementAt(100), true],
      ['below the window', createElementAt(2000), false],
      ['above the window', createElementAt(-10), false],
      [
        'off the window to the left',
        createElementAt(100, document.body, -5),
        false,
      ],
      ['in its container', createElementAt(250, container), true],
      // In the window, but scrolled out of the container's visible part.
      ['above its container', createElementAt(150, container), false],
      ['below its container', createElementAt(320, container), false],
    ] as const
    for (const [where, element, expected] of CASES) {
      expect(isInView(element), where).toBe(expected)
    }
  })

  it("leaves out the page's scroll padding only for an element that scrolls with the page", () => {
    setPageScrollPadding({ scrollPaddingTop: '220px' })
    const container = createScrollContainer()
    const fixedLayer = document.createElement('div')
    fixedLayer.style.position = 'fixed'
    document.body.append(fixedLayer)
    const fixedContainer = createScrollContainer()
    fixedLayer.append(fixedContainer)
    const CASES = [
      ['under the header', createElementAt(210), false],
      ['below the header', createElementAt(220), true],
      // Its container, 200px down, has scrolled partly under the header.
      [
        'in its container, under the header',
        createElementAt(210, container),
        false,
      ],
      // A dialog sits over the header, so the page's padding doesn't apply.
      ['on a fixed layer', createElementAt(210, fixedLayer), true],
      [
        'in a scroll container on a fixed layer',
        createElementAt(210, fixedContainer),
        true,
      ],
    ] as const
    for (const [where, element, expected] of CASES) {
      expect(isInView(element), where).toBe(expected)
    }
  })

  it('measures an element on a fixed layer against the window, not a scroll container outside the layer', () => {
    // A dialog rendered in place inside a scroll container, 200px to 300px
    // down, which doesn't move it.
    const container = createScrollContainer()
    const fixedLayer = document.createElement('div')
    fixedLayer.style.position = 'fixed'
    container.append(fixedLayer)
    const CASES = [
      // Above the container's visible part, which would count against it.
      [
        'in the window, outside the container',
        createElementAt(100, fixedLayer),
        true,
      ],
      // The window still bounds it.
      ['below the window', createElementAt(2000, fixedLayer), false],
    ] as const
    for (const [where, element, expected] of CASES) {
      expect(isInView(element), where).toBe(expected)
    }
  })
})
