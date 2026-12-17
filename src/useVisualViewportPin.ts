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
  isTextEntry,
  opensKeyboard,
  trackKeyboard,
  trackTap,
} from './utils'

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
 *   so the keyboard uncovers it instead of leaving a gap, and shrinks again
 *   if focus comes back to a field before the keyboard has gone;
 * - keeps iOS from scrolling the page to a text input tapped inside it, which
 *   would push the whole element up and back. It focuses the input itself,
 *   then once the keyboard is up, scrolls it into view within its own scroll
 *   container. A field the browser focuses another way still gets that
 *   scroll;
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
  // Where the keyboard is: the element stays at full height while it slides
  // away, so a scroll in between doesn't shrink the element back.
  const keyboardRef = useRef<ReturnType<typeof trackKeyboard> | null>(null)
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
      viewport && keyboardRef.current?.status() !== 'closing'
        ? `${viewport.height}px`
        : ''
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
    // Grows back as soon as focus leaves typing, and shrinks again if it
    // comes back first. Ahead of a field's own handlers, so a blur handler
    // sees the element at its full height already.
    const keyboard = trackKeyboard({ onChange: reposition })
    keyboardRef.current = keyboard
    reposition()

    // Capture, so these run before a field's own handlers.
    const tapListeners = trackTap(document, { capture: true })
    // Not passive: it cancels the tap's own focusing.
    const { listen, abort } = createListeners(document, { capture: true })
    listen('touchend', (e) => {
      const { target } = e
      // Not a textarea or contenteditable, where the browser's own focusing
      // puts the caret where the finger landed, which matters more there. Nor
      // a date or time input, whose picker the browser opens from the tap.
      if (
        !(
          tapListeners.isTap() &&
          target instanceof HTMLInputElement &&
          opensKeyboard(target) &&
          ref.current?.contains(target)
        )
      )
        return
      // Already focused, a tap only moves the caret, which scrolls nothing.
      if (target === document.activeElement) return
      // Cancels the browser's own focusing, and the page scroll iOS brings
      // with it. Focus from inside a touch handler still opens the keyboard.
      e.preventDefault()
      target.focus({ preventScroll: true })
      // Cancelling the touch cancels the click it would have made too.
      target.click()
    })
    return () => {
      tapListeners.abort()
      abort()
      keyboard.abort()
      keyboardRef.current = null
      if (ref.current) unpin(ref.current)
    }
  }, [enabled, reposition, ref])

  return setRef
}
