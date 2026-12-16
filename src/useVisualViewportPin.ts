/**
 * @fileoverview Pins a `fixed`, full-viewport element to the mobile *visual*
 * viewport, which the layout viewport -- and anything `fixed`-positioned
 * against it -- doesn't track.
 */

import { useCallback, useEffect, useRef } from 'react'
import { useEventListener } from 'usehooks-ts'

import { useScrollIntoView } from './useScrollIntoView'
import { useVisualViewportListener } from './useVisualViewportListener'
import {
  createListeners,
  isInView,
  isLeavingTextEntry,
  isTextEntry,
  opensKeyboard,
  trackTap,
} from './utils'
import type { Point } from './utils/layout'

/** How far above the page a tapped editor moves while its caret is placed. */
const OFFSCREEN_PX = 2000

/** The outermost contenteditable element `el` sits in, which takes its focus. */
const editingHostOf = (el: HTMLElement) => {
  let host = el
  while (host.parentElement?.isContentEditable) host = host.parentElement
  return host
}

/**
 * A collapsed range at the caret position under `point` inside `host`, or
 * `null` where the browser can't say or it lands outside `host`.
 */
const caretRangeAt = (host: HTMLElement, { x, y }: Point) => {
  // Typed as always there, though Safari only added the standard one in 18.2,
  // and WebKit's older one is all some engines have.
  const doc: Partial<
    Pick<Document, 'caretPositionFromPoint' | 'caretRangeFromPoint'>
  > = document
  let range: Range | null = null
  if (doc.caretPositionFromPoint) {
    const position = doc.caretPositionFromPoint(x, y)
    if (position) {
      range = document.createRange()
      range.setStart(position.offsetNode, position.offset)
    }
  } else {
    range = doc.caretRangeFromPoint?.(x, y) ?? null
  }
  return range && host.contains(range.startContainer) ? range : null
}

/** Undoes what pinning set on `el`. */
const unpin = (el: HTMLElement) => {
  el.style.transform = ''
  el.style.height = ''
}

/**
 * Give the returned callback ref to a `fixed inset-0` element. While
 * `enabled`, it keeps that element matched to `window.visualViewport`:
 *
 * - caps the element's height to `visualViewport.height`, so its own
 *   overflow can still reach content the keyboard would otherwise cover --
 *   the layout viewport, and this element with it, doesn't shrink when the
 *   keyboard opens, only the visual one does. It grows back as soon as focus
 *   leaves typing, rather than once the keyboard has finished sliding away,
 *   so the keyboard uncovers it instead of leaving a gap;
 * - keeps iOS from scrolling the page to a text input or contenteditable
 *   tapped inside it, which would push the whole element up and back. It
 *   focuses the field itself, with a contenteditable's caret where the finger
 *   landed, then once the keyboard is up, scrolls it into view within its own
 *   scroll container. A textarea, or a field the browser focuses another
 *   way, still gets that scroll;
 * - resets any page scroll iOS injects anyway, since a `fixed` element has
 *   nothing legitimate to scroll for;
 * - counter-translates the element by `visualViewport.offsetTop`, the drift
 *   between the visual and layout viewports (e.g. under pinch zoom).
 *
 * @example
 * ```tsx
 * // `sheetRef` is kept pointing at the sheet; attach the returned ref, not it.
 * const sheetRef = useRef<HTMLElement | null>(null)
 * const pinRef = useVisualViewportPin(sheetRef, open)
 *
 * return (
 *   <div ref={pinRef} className="fixed inset-0 overflow-y-auto">
 *     {children}
 *   </div>
 * )
 * ```
 */
export const useVisualViewportPin = (
  ref: React.MutableRefObject<HTMLElement | null>,
  enabled: boolean
) => {
  // Set while the keyboard slides away, until the viewport reports it gone,
  // so a scroll in between doesn't shrink the element back.
  const isKeyboardLeavingRef = useRef(false)
  const { scrollIntoView } = useScrollIntoView({ scrollBehavior: 'smooth' })

  const reposition = useCallback(() => {
    if (!enabled) return
    window.scrollTo(0, 0)
    const viewport = window.visualViewport
    const el = ref.current
    if (!el) return
    el.style.transform = viewport?.offsetTop
      ? `translateY(${viewport.offsetTop}px)`
      : ''
    el.style.height =
      viewport && !isKeyboardLeavingRef.current ? `${viewport.height}px` : ''
  }, [enabled, ref])

  // A portal (Radix's included) may attach the element after this hook's own
  // effect below has run -- correct its position when the node actually
  // arrives, not only on a later scroll or resize. Detaching (`node` is
  // `null`) can likewise happen before the effect's own cleanup runs -- e.g.
  // React nulling the ref ahead of an unmount triggered by the same
  // `enabled` change -- so the outgoing node's positioning is cleared here
  // too, rather than relying on `ref.current` still pointing at it there.
  const setRef = useCallback(
    (node: HTMLElement | null) => {
      if (!node && ref.current) unpin(ref.current)
      ref.current = node
      if (node) reposition()
    },
    [ref, reposition]
  )

  // Subscribed whether or not `enabled`, since `reposition` already does
  // nothing while it isn't.
  useVisualViewportListener('resize', () => {
    // The keyboard has finished opening or closing.
    isKeyboardLeavingRef.current = false
    reposition()
    if (!enabled) return
    // The field it opened for, which no page scroll brought into view.
    const field = document.activeElement
    if (isTextEntry(field) && ref.current?.contains(field) && !isInView(field))
      scrollIntoView(field, 'nearest')
  })
  useVisualViewportListener('scroll', reposition)
  useEventListener('scroll', reposition, undefined, { passive: true })

  useEffect(() => {
    if (!enabled) return
    reposition()

    // Capture throughout, so these run before a field's own handlers: a blur
    // handler sees the element at its full height already.
    const tapListeners = trackTap(document, { capture: true })
    // Not passive: it cancels the tap's own focusing.
    const { listen, abort } = createListeners(document, { capture: true })
    listen('touchend', (e) => {
      const { target } = e
      // Not a date or time input, whose picker the browser opens from the tap.
      // Nor a textarea, whose caret no script can place where the finger
      // landed, which matters more there than the scroll.
      if (
        !(
          tapListeners.isTap() &&
          opensKeyboard(target) &&
          !(target instanceof HTMLTextAreaElement) &&
          ref.current?.contains(target)
        )
      )
        return
      const field =
        target instanceof HTMLInputElement ? target : editingHostOf(target)
      // Already focused, a tap only moves the caret, which scrolls nothing.
      if (field.contains(document.activeElement)) return

      if (field instanceof HTMLInputElement) {
        // Cancels the browser's own focusing, and the page scroll iOS brings
        // with it. Focus from inside a touch handler still opens the keyboard.
        e.preventDefault()
        field.focus({ preventScroll: true })
        // Cancelling the touch cancels the click it would have made too.
        field.click()
        return
      }

      // A contenteditable gets its caret put where the finger landed, which
      // the browser's own focusing would have done. Where that can't be
      // found, the browser keeps the tap, scroll and all. Its click isn't
      // replayed: clicking a link in it would follow the link.
      const start = tapListeners.getStart()
      const range = start && caretRangeAt(field, start)
      if (!range) return
      e.preventDefault()
      // Safari scrolls the page to show a caret placed in a contenteditable,
      // `preventScroll` or not. Moved far above the page for that moment, it
      // has nowhere to scroll to, and it's back before the next frame paints.
      const { transform } = field.style
      field.style.transform = `translateY(-${OFFSCREEN_PX}px)`
      field.focus({ preventScroll: true })
      const selection = getSelection()
      selection?.removeAllRanges()
      selection?.addRange(range)
      requestAnimationFrame(() => {
        field.style.transform = transform
      })
    })
    listen('focusout', (e) => {
      const el = ref.current
      if (!(el && isLeavingTextEntry(e) && el.contains(e.target as Node)))
        return
      isKeyboardLeavingRef.current = true
      el.style.height = ''
    })

    return () => {
      tapListeners.abort()
      abort()
      isKeyboardLeavingRef.current = false
      if (ref.current) unpin(ref.current)
    }
  }, [enabled, reposition, ref])

  return setRef
}
