/**
 * @fileoverview Helpers for where elements sit on screen, and where scrolling
 * them puts them.
 */

import { isOnFixedLayer } from './layout-internal'

/** An x and y pair, in px. */
export interface Point {
  x: number
  y: number
}

/**
 * The nearest ancestor of `node` whose own overflow scrolls, or the document's
 * scrolling element when none does.
 *
 * On a fixed layer, like a dialog, a scroll container outside that layer
 * doesn't move `node`, so it's skipped. That covers one between a fixed
 * element and a transformed or filtered ancestor, which the fixed element
 * then moves with in place of the viewport.
 */
export const findScrollableAncestor = (node: HTMLElement): HTMLElement => {
  // Whether the walk is between a fixed element and whatever it's laid out
  // against, where a scroll container doesn't move it.
  let pastFixed = false
  for (let el: HTMLElement | null = node; el; el = el.parentElement) {
    const style = getComputedStyle(el)
    // That ancestor moves the fixed element with it, so one that scrolls, or
    // a scroll container around it, moves it too.
    if (pastFixed && holdsFixedDescendants(style)) pastFixed = false
    // The node is what gets scrolled into view, not where it scrolls. A fixed
    // element that scrolls does move what's inside it, so overflow comes
    // before position.
    const scrolls = style.overflowY === 'auto' || style.overflowY === 'scroll'
    if (el !== node && !pastFixed && scrolls) return el
    if (style.position === 'fixed') pastFixed = true
  }
  return (
    (document.scrollingElement as HTMLElement | null) ??
    document.documentElement
  )
}

/**
 * Whether an element with `style` is what a fixed descendant is laid out
 * against, in place of the viewport, so it moves with the element.
 */
const holdsFixedDescendants = (style: CSSStyleDeclaration) => {
  // Unset, a test DOM leaves these empty, or undefined where it doesn't know
  // the property, where a browser gives `none`.
  const isSet = (value: string | undefined) =>
    Boolean(value) && value !== 'none'
  const contain = style.contain.split(' ')
  const willChange = style.willChange.split(',').map((value) => value.trim())
  return (
    [
      style.transform,
      style.translate,
      style.rotate,
      style.scale,
      style.perspective,
      style.filter,
      style.backdropFilter,
    ].some(isSet) ||
    ['layout', 'paint', 'strict', 'content'].some((value) =>
      contain.includes(value)
    ) ||
    ['transform', 'translate', 'rotate', 'scale', 'perspective', 'filter'].some(
      (value) => willChange.includes(value)
    )
  )
}

/** A scroll padding's computed value in px, where a percentage is of the scrollport's height. */
const toScrollPaddingPx = (value: string, scrollportHeight: number) => {
  // `auto`, and the empty value a DOM that doesn't lay out leaves, are none.
  // So is a `calc()` mixing a percentage and a length, which the browser
  // keeps unresolved; a plain length or percentage, as Tailwind's
  // `scroll-pt-*` gives, comes through.
  const length = Number.parseFloat(value) || 0
  return value.endsWith('%') ? (length / 100) * scrollportHeight : length
}

/**
 * The visible top and bottom of `scrollParent`, in viewport coordinates.
 *
 * For the document's scrolling element, that's the window, not the whole
 * scrolled page.
 * Leaves out its scroll padding, which marks what a sticky header or footer
 * covers, as the browser's own `scrollIntoView` does, and what the on-screen
 * keyboard covers.
 */
export const getVisibleBounds = (scrollParent: HTMLElement) => {
  let top: number
  let bottom: number
  // The document's scrolling element measures its whole scrolled height, not
  // the part of it on screen.
  if (scrollParent === document.scrollingElement) {
    top = 0
    bottom = window.innerHeight
  } else {
    top = scrollParent.getBoundingClientRect().top + scrollParent.clientTop
    bottom = top + scrollParent.clientHeight
  }
  const { scrollPaddingTop, scrollPaddingBottom } =
    getComputedStyle(scrollParent)
  const height = bottom - top
  // Only the visual viewport shrinks for the keyboard, so its bottom caps
  // ours. The top stays, since `useScrollOnFocus` measures from it.
  const viewport = window.visualViewport
  const viewportBottom = viewport
    ? viewport.offsetTop + viewport.height
    : Number.POSITIVE_INFINITY
  return {
    top: top + toScrollPaddingPx(scrollPaddingTop, height),
    bottom: Math.min(
      bottom - toScrollPaddingPx(scrollPaddingBottom, height),
      viewportBottom
    ),
  }
}

/** Where to put an element scrolled into view, named as `Element.scrollIntoView`'s `block` names them. */
export type ScrollBlock = Extract<
  ScrollLogicalPosition,
  'start' | 'center' | 'nearest'
>

/**
 * The `scrollTop` that puts `el` where `block` asks, within `scrollParent` --
 * by default, its nearest scrollable ancestor.
 *
 * `start` aligns its top edge. `center` centers it, or aligns its top edge
 * when it's too tall to fit. `nearest` shows all of it with the least
 * movement: unchanged when it's already fully visible, its bottom edge
 * aligned when it's cut off below, and its top edge aligned when it's cut off
 * above or too tall to fit. An element on a fixed layer, which the page's
 * scroll doesn't move, leaves the page where it is, as the browser's own
 * `scrollIntoView` does.
 */
export const getTargetScrollTop = (
  el: HTMLElement,
  block: ScrollBlock,
  scrollParent: HTMLElement = findScrollableAncestor(el)
) => {
  if (scrollParent === document.scrollingElement && isOnFixedLayer(el)) {
    return scrollParent.scrollTop
  }
  const rect = el.getBoundingClientRect()
  const visible = getVisibleBounds(scrollParent)
  const tooTall = rect.bottom - rect.top > visible.bottom - visible.top
  if (block === 'center' && !tooTall) {
    const offCenter =
      (rect.top + rect.bottom) / 2 - (visible.top + visible.bottom) / 2
    return scrollParent.scrollTop + offCenter
  }
  if (block === 'start' || rect.top < visible.top || tooTall) {
    return scrollParent.scrollTop + (rect.top - visible.top)
  }
  if (rect.bottom > visible.bottom) {
    return scrollParent.scrollTop + (rect.bottom - visible.bottom)
  }
  return scrollParent.scrollTop
}

/**
 * How much of the screen is free above and below `el`, in px.
 *
 * Measured against the visual viewport where there is one, so the part an
 * open on-screen keyboard covers doesn't count as free.
 */
export const getRoomAround = (el: Element) => {
  const { top, bottom } = el.getBoundingClientRect()
  const viewport = window.visualViewport
  // The visual viewport sits `offsetTop` down the layout viewport, which is
  // what `getBoundingClientRect` measures against.
  const visibleTop = viewport?.offsetTop ?? 0
  const visibleBottom = visibleTop + (viewport?.height ?? window.innerHeight)
  return { above: top - visibleTop, below: visibleBottom - bottom }
}

/** How tall `el`'s content is, inside its padding and border. */
export const getContentHeight = (el: HTMLElement) => {
  const { paddingTop, paddingBottom } = getComputedStyle(el)
  // A DOM that doesn't lay out may leave it empty, which is no padding.
  const padding =
    (Number.parseFloat(paddingTop) || 0) +
    (Number.parseFloat(paddingBottom) || 0)
  return el.clientHeight - padding
}

/**
 * Whether all of `el` is on screen: inside the window, and inside the visible
 * part of its scroll container, neither counting what their scroll padding
 * marks off.
 *
 * The page's scroll padding counts only for an element that scrolls with the
 * page, as the browser's own does: one on a fixed layer, like a dialog, sits
 * over the header that padding keeps clear of.
 */
export const isInView = (el: HTMLElement) => {
  const { top, right, bottom, left } = el.getBoundingClientRect()
  const scrollParent = findScrollableAncestor(el)
  const page = isOnFixedLayer(el)
    ? { top: 0, bottom: window.innerHeight }
    : getVisibleBounds(
        (document.scrollingElement as HTMLElement | null) ??
          document.documentElement
      )
  // With no scroll container of its own, a fixed element's is the page, which
  // doesn't move it.
  const container =
    scrollParent === document.scrollingElement
      ? page
      : getVisibleBounds(scrollParent)
  return (
    top >= Math.max(container.top, page.top) &&
    bottom <= Math.min(container.bottom, page.bottom) &&
    left >= 0 &&
    right <= window.innerWidth
  )
}
