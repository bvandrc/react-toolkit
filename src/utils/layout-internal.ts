/**
 * @fileoverview Layout helpers for the package's own code, which more than
 * one module needs; not exported from the package.
 */

/**
 * A computed CSS length's px value, or 0 for one that isn't a number, like
 * `auto` or the empty value a DOM that doesn't lay out leaves.
 */
export const toPx = (value: string) => Number.parseFloat(value) || 0

/** Leeway for the subpixel widths `scrollWidth` and `clientWidth` round. */
const ROUNDING_PX = 1

/** Whether `el`'s content runs wider than it. */
export const getIsOverflowing = (el: HTMLElement) =>
  el.scrollWidth - el.clientWidth > ROUNDING_PX

/** Whether `el`, or an ancestor, is `position: fixed`, which keeps it still as the page scrolls. */
export const isOnFixedLayer = (el: HTMLElement) => {
  // A fixed element inside a transformed or filtered ancestor scrolls with
  // the page all the same, which this doesn't catch; dialogs portal to the
  // body, out of any such ancestor.
  for (let node: HTMLElement | null = el; node; node = node.parentElement) {
    if (getComputedStyle(node).position === 'fixed') return true
  }
  return false
}
