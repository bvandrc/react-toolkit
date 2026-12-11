/**
 * @fileoverview Where focus goes in a Radix dialog, for the moments Radix's
 * own choice would put it somewhere unhelpful.
 */

import { blurFocusedTextInput } from './input'
import { shouldScrollInstantly, toPx } from './layout-internal'

/**
 * Focuses a Radix dialog's own box as it opens, rather than whatever Radix
 * would pick, so focus starts inside it without landing on a control.
 *
 * Pass it as the content's `onOpenAutoFocus`. Tab from there reaches the
 * dialog's first control.
 */
export const focusDialogItself = (e: Event) => {
  e.preventDefault()
  // Radix dispatches the event on the content element itself.
  if (e.currentTarget instanceof HTMLElement) e.currentTarget.focus()
}

/**
 * Focuses the element with this id as a Radix dialog opens, and scrolls the
 * dialog's box to put it at the top, rather than letting Radix focus the first
 * control.
 *
 * Pass it, bound to the id, as the content's `onOpenAutoFocus`. The content
 * must be the box that scrolls, and positioned, as Radix's fixed content is.
 * The element needs a `tabIndex` to take focus; one that still can't leaves
 * focus on the dialog itself. Without the element, Radix's own choice stands.
 *
 * With `scrollDelayMs`, the dialog opens at the top and glides down to the
 * element after that long, or jumps there for a user who prefers reduced
 * motion. Scrolling, tapping, or pressing a key in the dialog before then
 * cancels it.
 */
export const focusAndScrollTo =
  (id: string, { scrollDelayMs }: { scrollDelayMs?: number } = {}) =>
  (e: Event) => {
    // Radix dispatches the event on the content element itself.
    const content = e.currentTarget
    const target = document.getElementById(id)
    if (!(content instanceof HTMLElement && target && content.contains(target)))
      return

    // Radix's focus would scroll back up to the first control.
    e.preventDefault()
    target.focus({ preventScroll: true })
    // With Radix's focus cancelled, a target that can't take focus would
    // leave it on whatever is behind the dialog.
    if (document.activeElement !== target)
      content.focus({ preventScroll: true })

    const getScrollTop = () =>
      getOffsetWithin(target, content) -
      // Leaves the box's own top padding above the element.
      toPx(getComputedStyle(content).paddingTop)

    if (scrollDelayMs === undefined) {
      content.scrollTop = getScrollTop()
      return
    }

    const stopListening = () => {
      for (const type of USER_SCROLL_EVENTS)
        content.removeEventListener(type, cancel)
    }
    const timer = setTimeout(() => {
      stopListening()
      // Measured now, past the opening zoom, so a layout shift during the
      // delay, like a font loading, is counted.
      const top = getScrollTop()
      if (shouldScrollInstantly()) content.scrollTop = top
      else content.scrollTo({ top, behavior: 'smooth' })
    }, scrollDelayMs)
    // A user already moving around the dialog keeps their place. One that
    // closes it first leaves a detached box, where the scroll does nothing.
    const cancel = () => {
      clearTimeout(timer)
      stopListening()
    }
    for (const type of USER_SCROLL_EVENTS)
      content.addEventListener(type, cancel, { passive: true })
  }

// What a user does to move around a dialog themselves.
const USER_SCROLL_EVENTS = [
  'wheel',
  'touchstart',
  'pointerdown',
  'keydown',
] as const

// Measured on offsets rather than bounding boxes, which the dialog's opening
// zoom would scale.
const getOffsetWithin = (element: HTMLElement, container: HTMLElement) => {
  let offset = 0
  let current: Element | null = element
  while (current instanceof HTMLElement && current !== container) {
    offset += current.offsetTop
    current = current.offsetParent
  }
  return offset
}

/**
 * Takes focus off a focused text field onto the dialog holding it, for an
 * Escape meant to leave the field, and says whether there was one to leave.
 */
export const leaveTextField = () =>
  // Escape only reaches the topmost dialog, so the field's closest one is it.
  blurFocusedTextInput(
    document.activeElement?.closest<HTMLElement>(
      '[role="dialog"], [role="alertdialog"]'
    )
  )
