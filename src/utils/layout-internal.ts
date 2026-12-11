/**
 * @fileoverview Layout helpers for the package's own code, which more than
 * one module needs; not exported from the package.
 */

/**
 * A computed CSS length's px value, or 0 for one that isn't a number, like
 * `auto` or the empty value a DOM that doesn't lay out leaves.
 */
export const toPx = (value: string) => Number.parseFloat(value) || 0

/**
 * Whether a smooth scroll should jump instead: the user prefers reduced
 * motion, or the DOM can't say, like jsdom, which has no `matchMedia`.
 */
export const shouldScrollInstantly = () =>
  typeof window.matchMedia !== 'function' ||
  window.matchMedia('(prefers-reduced-motion: reduce)').matches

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
