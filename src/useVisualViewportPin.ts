/**
 * @fileoverview Pins a `fixed`, full-viewport element to the mobile *visual*
 * viewport, which the layout viewport -- and anything `fixed`-positioned
 * against it -- doesn't track.
 */

import { useCallback, useEffect, useRef } from 'react'
import { useEventListener } from 'usehooks-ts'

import { useScrollIntoView } from './useScrollIntoView'
import { useVisualViewportListener } from './useVisualViewportListener'
import { clientPointOf, isInView, isTextEntry, type Point } from './utils'

/** How far a finger can move and still be tapping, rather than dragging. */
const TAP_MAX_DISTANCE_PX = 10

/** Undoes what pinning set on `el`. */
const unpin = (el: HTMLElement) => {
  el.style.transform = ''
  el.style.height = ''
}

/**
 * Whether tapping `target` is left to this hook to focus: a text input.
 *
 * Not a textarea or contenteditable, where the browser's own focusing puts the
 * caret where the finger landed, which matters more there.
 */
const isTextInput = (target: EventTarget | null): target is HTMLInputElement =>
  target instanceof HTMLInputElement && isTextEntry(target)

/** Whether a `focusout` sends the keyboard away: focus leaves typing for something that takes none. */
const isLeavingTyping = ({ target, relatedTarget }: FocusEvent) =>
  target instanceof Element &&
  isTextEntry(target) &&
  !(relatedTarget instanceof Element && isTextEntry(relatedTarget))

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

    let tapStart: Point | null = null
    const onTouchStart = (e: TouchEvent) => {
      // A second finger is a pinch, never a tap.
      tapStart = e.touches.length === 1 ? clientPointOf(e) : null
    }
    const onTouchMove = (e: TouchEvent) => {
      const point = clientPointOf(e)
      if (
        tapStart &&
        (!point ||
          Math.hypot(point.x - tapStart.x, point.y - tapStart.y) >
            TAP_MAX_DISTANCE_PX)
      )
        tapStart = null
    }
    const onTouchEnd = (e: TouchEvent) => {
      const wasTap = tapStart !== null
      tapStart = null
      const { target } = e
      if (!(wasTap && isTextInput(target) && ref.current?.contains(target)))
        return
      // Already focused, a tap only moves the caret, which scrolls nothing.
      if (target === document.activeElement) return
      // Cancels the browser's own focusing, and the page scroll iOS brings
      // with it. Focus from inside a touch handler still opens the keyboard.
      e.preventDefault()
      target.focus({ preventScroll: true })
    }
    const onFocusOut = (e: FocusEvent) => {
      const el = ref.current
      if (!(el && isLeavingTyping(e) && el.contains(e.target as Node))) return
      isKeyboardLeavingRef.current = true
      el.style.height = ''
    }

    // Capture, so it runs before a field's own handlers: a blur handler sees
    // the element at its full height already.
    document.addEventListener('touchstart', onTouchStart, {
      capture: true,
      passive: true,
    })
    document.addEventListener('touchmove', onTouchMove, {
      capture: true,
      passive: true,
    })
    // Not passive: it cancels the tap's own focusing.
    document.addEventListener('touchend', onTouchEnd, { capture: true })
    document.addEventListener('focusout', onFocusOut, { capture: true })

    return () => {
      document.removeEventListener('touchstart', onTouchStart, {
        capture: true,
      })
      document.removeEventListener('touchmove', onTouchMove, { capture: true })
      document.removeEventListener('touchend', onTouchEnd, { capture: true })
      document.removeEventListener('focusout', onFocusOut, { capture: true })
      isKeyboardLeavingRef.current = false
      if (ref.current) unpin(ref.current)
    }
  }, [enabled, reposition, ref])

  return setRef
}
