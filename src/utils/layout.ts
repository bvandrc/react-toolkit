/**
 * @fileoverview Helpers for where elements sit on screen, and where scrolling
 * them puts them.
 */

import { isOnFixedLayer, toPx } from './layout-internal'

/** An x and y pair, in px. */
export interface Point {
  x: number
  y: number
}

/**
 * The nearest ancestor of `node` whose own overflow scrolls, or the document's
 * scrolling element when none does.
 *
 * On a fixed layer, like a dialog, only a scroll container inside that layer
 * counts, since scrolling one outside it doesn't move `node`. With none
 * there, it's the document's scrolling element, which the layout helpers
 * leave still for an element on a fixed layer.
 */
export const findScrollableAncestor = (node: HTMLElement): HTMLElement => {
  const page =
    (document.scrollingElement as HTMLElement | null) ??
    document.documentElement
  for (let el: HTMLElement | null = node; el; el = el.parentElement) {
    const { overflowY, position } = getComputedStyle(el)
    // The node is what gets scrolled into view, not where it scrolls. A fixed
    // element that scrolls does move what's inside it, so overflow comes
    // first.
    if (el !== node && (overflowY === 'auto' || overflowY === 'scroll')) {
      return el
    }
    // A fixed element inside a transformed or filtered ancestor moves with
    // that ancestor, and so with a scroll container around it, which this
    // misses, as `isOnFixedLayer` does; dialogs portal to the body, out of
    // any such ancestor.
    if (position === 'fixed') return page
  }
  return page
}

/**
 * Whether a smooth scroll should jump instead: the user prefers reduced
 * motion, or the DOM can't say, like jsdom, which has no `matchMedia`.
 *
 * @example
 * ```ts
 * if (shouldScrollInstantly()) box.scrollTop = top
 * else box.scrollTo({ top, behavior: 'smooth' })
 * ```
 */
export const shouldScrollInstantly = () =>
  typeof window.matchMedia !== 'function' ||
  window.matchMedia('(prefers-reduced-motion: reduce)').matches

/** A scroll padding's computed value in px, where a percentage is of the scrollport's height. */
const toScrollPaddingPx = (value: string, scrollportHeight: number) => {
  // `auto`, and the empty value a DOM that doesn't lay out leaves, are none.
  // So is a `calc()` mixing a percentage and a length, which the browser
  // keeps unresolved; a plain length or percentage, as Tailwind's
  // `scroll-pt-*` gives, comes through.
  const length = toPx(value)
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
  return el.clientHeight - toPx(paddingTop) - toPx(paddingBottom)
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

/** Leeway for the subpixel widths `scrollWidth` and `clientWidth` round. */
const ROUNDING_PX = 1

/**
 * Whether `el`'s content runs wider than its box, scrolled or hidden alike.
 *
 * Only the width counts, not the height. An overflow of a single pixel doesn't
 * count, since the browser rounds widths and content that fits can measure that
 * much over.
 *
 * To follow it as things change, see `useIsTruncated` for text and
 * `useCollapseToFit` for a row.
 */
export const isOverflowing = (el: HTMLElement) =>
  el.scrollWidth - el.clientWidth > ROUNDING_PX
