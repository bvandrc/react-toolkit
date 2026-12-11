/**
 * @fileoverview Layout helpers for the package's own code, which more than
 * one module needs; not exported from the package.
 */

/**
 * Whether a smooth scroll should jump instead: the user asks for less motion,
 * or the DOM can't say, like jsdom, which has no `matchMedia`.
 */
export const prefersReducedMotion = () =>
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
