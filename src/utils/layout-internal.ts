/**
 * @fileoverview Layout helpers for the package's own code, which more than
 * one module needs; not exported from the package.
 */

/**
 * Whether `el`, or an ancestor, is `position: fixed` against the viewport,
 * which keeps it still as the page scrolls.
 */
export const isOnFixedLayer = (el: HTMLElement) => {
  let fixed = false
  for (let node: HTMLElement | null = el; node; node = node.parentElement) {
    const style = getComputedStyle(node)
    // A fixed element inside this one moves with it, and so with the page.
    if (fixed && holdsFixedDescendants(style)) fixed = false
    if (style.position === 'fixed') fixed = true
  }
  return fixed
}

/**
 * Whether an element with `style` is what a fixed descendant is laid out
 * against, in place of the viewport, so the descendant moves with it.
 */
export const holdsFixedDescendants = (style: CSSStyleDeclaration) => {
  // Unset, a test DOM leaves these empty, or undefined where it doesn't know
  // the property, where a browser gives `none`.
  const isSet = (value: string | undefined) =>
    Boolean(value) && value !== 'none'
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
    /\b(layout|paint|strict|content)\b/.test(style.contain) ||
    /\b(transform|translate|rotate|scale|perspective|filter)\b/.test(
      style.willChange
    )
  )
}
