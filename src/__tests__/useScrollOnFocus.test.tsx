import { act, fireEvent, render } from '@testing-library/react'
import type { SetOptional } from 'type-fest'

import {
  type MockScrollLayoutState,
  mockResizeObserver,
  mockScrollLayout,
  mockTouchDevice,
  mockVisualViewport,
} from '@/test-support'
import type { ScrollIntoViewBehavior } from '@/useScrollIntoView'
import { useScrollOnFocus } from '../useScrollOnFocus'

const T_IDS = {
  SCROLL_PARENT: 'scroll-parent',
  FIELD: 'field',
}

const Field = ({
  scrollBehavior,
}: {
  scrollBehavior?: ScrollIntoViewBehavior
}) => {
  const handlers = useScrollOnFocus('nearest', { scrollBehavior })
  // `fireEvent.focus`/`blur` dispatch directly, so this needs no real
  // interactivity of its own -- only the focus/blur handlers under test.
  return <div data-testid={T_IDS.FIELD} {...handlers} />
}

/** How much of the scroll container shows at once. */
const VISIBLE_HEIGHT = 200

/**
 * Renders the field inside a scrollable ancestor, laid out as `layout` says.
 *
 * `VISIBLE_HEIGHT` shows unless `layout` says otherwise. `layout` is read
 * live, so a case can resize the field by changing it.
 */
const renderFieldInScrollParent = (
  layout: SetOptional<MockScrollLayoutState, 'visibleHeight'>,
  scrollBehavior?: ScrollIntoViewBehavior
) => {
  const { getByTestId } = render(
    <div data-testid={T_IDS.SCROLL_PARENT} style={{ overflowY: 'auto' }}>
      <Field scrollBehavior={scrollBehavior} />
    </div>
  )
  const scrollParent = getByTestId(T_IDS.SCROLL_PARENT)
  const field = getByTestId(T_IDS.FIELD)
  // Onto the case's own object, so what it changes later still reaches the mock.
  mockScrollLayout(
    scrollParent,
    field,
    Object.assign(layout, {
      visibleHeight: layout.visibleHeight ?? VISIBLE_HEIGHT,
    })
  )
  return { field, scrollParent }
}

describe('useScrollOnFocus', () => {
  it('scrolls a partly hidden field fully into view on focus, touch screen or not', () => {
    mockTouchDevice(false)
    const { field, scrollParent } = renderFieldInScrollParent({
      top: 150,
      height: 100,
    })

    fireEvent.focus(field)

    // Which way and how far for each case is `useScrollIntoView`'s own
    // behavior to cover -- this only checks that focus asks it to scroll.
    expect(scrollParent.scrollTop).toBe(50)
  })

  it('keeps the field fully in view as it grows while focused', () => {
    mockTouchDevice(false)
    const reportResize = mockResizeObserver()
    const layout = { top: 50, height: 100 }
    const { field, scrollParent } = renderFieldInScrollParent(layout)

    fireEvent.focus(field)
    // A toolbar expanding under the text, say.
    layout.height = 180
    reportResize()

    expect(scrollParent.scrollTop).toBe(30)
  })

  it('keeps the field fully in view as the on-screen keyboard opens', () => {
    mockTouchDevice(true)
    const viewport = mockVisualViewport({ height: 800 })
    const layout = { top: 50, height: 100, visibleHeight: VISIBLE_HEIGHT }
    const { field, scrollParent } = renderFieldInScrollParent(layout)

    fireEvent.focus(field)
    // The keyboard covers the bottom of the container along with the page.
    layout.visibleHeight = 120
    viewport.change({ height: 500 }, 'resize')

    expect(scrollParent.scrollTop).toBe(30)
  })

  it('scrolls the field clear of the keyboard where the container keeps its height', () => {
    mockTouchDevice(true)
    const viewport = mockVisualViewport({ height: 800 })
    // A `fixed` sheet, say: the keyboard covers its bottom rather than
    // shrinking it, and only the visual viewport says so.
    const { field, scrollParent } = renderFieldInScrollParent({
      top: 50,
      height: 100,
    })

    fireEvent.focus(field)
    viewport.change({ height: 120 }, 'resize')

    expect(scrollParent.scrollTop).toBe(30)
  })

  it('stops following resizes once blurred', () => {
    mockTouchDevice(false)
    const reportResize = mockResizeObserver()
    const layout = { top: 50, height: 100 }
    const { field, scrollParent } = renderFieldInScrollParent(layout)

    fireEvent.focus(field)
    fireEvent.blur(field)
    layout.height = 180
    reportResize()

    expect(scrollParent.scrollTop).toBe(0)
  })

  it('puts the field back where focus left it once the keyboard closes, on touch devices', () => {
    mockTouchDevice(true)
    const { field, scrollParent } = renderFieldInScrollParent({
      top: 50,
      height: 100,
    })

    fireEvent.focus(field)
    // iOS scrolling the container on its own to keep the caret clear.
    scrollParent.scrollTop = 120
    fireEvent.blur(field)

    expect(scrollParent.scrollTop).toBe(0)
  })

  it('leaves the page behind a fixed layer where it is once the keyboard closes, though the field moved', () => {
    mockTouchDevice(true)
    // A dialog with no scroll container of its own, so the page is the
    // field's scroll parent.
    const { getByTestId } = render(
      <div style={{ position: 'fixed' }}>
        <Field />
      </div>
    )
    const field = getByTestId(T_IDS.FIELD)
    const fieldRect = { y: 100, height: 40 }
    vi.spyOn(field, 'getBoundingClientRect').mockImplementation(() =>
      DOMRect.fromRect(fieldRect)
    )
    const page = document.documentElement
    // Scrolled for real rather than through a getter spy: spying both halves
    // of `scrollTop` restores the setter's spy over the getter's original,
    // leaving the page reading 300 for every file after this one.
    page.scrollTop = 300
    const setScrollTop = vi.spyOn(page, 'scrollTop', 'set')

    fireEvent.focus(field)
    // The dialog re-centering as the keyboard closes.
    fieldRect.y = 200
    fireEvent.blur(field)

    // Written back to where it was, rather than 100px on to 400.
    expect(setScrollTop.mock.calls).toEqual([[300]])
  })

  it('leaves the scroll position alone on blur without a touch screen', () => {
    mockTouchDevice(false)
    const { field, scrollParent } = renderFieldInScrollParent({
      top: 50,
      height: 100,
    })

    fireEvent.focus(field)
    scrollParent.scrollTop = 120
    fireEvent.blur(field)

    expect(scrollParent.scrollTop).toBe(120)
  })

  it('leaves the scroll position alone on a blur that hands focus to another control', () => {
    mockTouchDevice(true)
    const { field, scrollParent } = renderFieldInScrollParent({
      top: 50,
      height: 100,
    })
    const other = document.createElement('button')
    document.body.appendChild(other)

    fireEvent.focus(field)
    scrollParent.scrollTop = 120
    fireEvent.blur(field, { relatedTarget: other })

    expect(scrollParent.scrollTop).toBe(120)
  })

  it('leaves the scroll position alone on a blur made mid-drag, as closing the keyboard by dragging does', () => {
    mockTouchDevice(true)
    const { field, scrollParent } = renderFieldInScrollParent({
      top: 50,
      height: 100,
    })

    fireEvent.focus(field)
    fireEvent.touchStart(document, { touches: [{ clientX: 50, clientY: 300 }] })
    scrollParent.scrollTop = 120
    fireEvent.blur(field)

    expect(scrollParent.scrollTop).toBe(120)
  })

  it('puts the field back where a smooth scroll landed it once the keyboard closes', () => {
    mockTouchDevice(true)
    const { field, scrollParent } = renderFieldInScrollParent(
      { top: 150, height: 100 },
      'smooth'
    )

    fireEvent.focus(field)
    // The smooth scroll landing.
    scrollParent.scrollTop = 50
    act(() => {
      scrollParent.dispatchEvent(new Event('scrollend'))
    })
    // iOS scrolling the container on its own to keep the caret clear.
    scrollParent.scrollTop = 120
    fireEvent.blur(field)

    expect(scrollParent.scrollTop).toBe(50)
  })

  it('leaves the field where a blur stopped a smooth scroll, on touch devices', () => {
    mockTouchDevice(true)
    const { field, scrollParent } = renderFieldInScrollParent(
      { top: 150, height: 100 },
      'smooth'
    )

    fireEvent.focus(field)
    // The smooth scroll partway there when the blur stops it.
    scrollParent.scrollTop = 30
    fireEvent.blur(field)

    expect(scrollParent.scrollTop).toBe(30)
  })
})
