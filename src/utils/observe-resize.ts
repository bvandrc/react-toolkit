/**
 * @fileoverview Watching elements for size changes, for the package's own
 * hooks; not exported from the package.
 */

/**
 * Calls `onResize` when any of `elements` changes size, and once as each
 * starts being watched. Returns what stops it, fit to be an effect's cleanup.
 */
export const observeResize = (elements: Element[], onResize: () => void) => {
  const observer = new ResizeObserver(() => onResize())
  for (const element of elements) {
    observer.observe(element)
  }
  return () => observer.disconnect()
}
