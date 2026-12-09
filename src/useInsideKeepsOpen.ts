/**
 * @fileoverview Hook that keeps a Radix popover or menu open when a press or
 * focus lands in an element outside it that belongs with it, such as the field
 * it drops from.
 */

import { useCallback, useEffect, useRef } from 'react'

// Not `instanceof Node`, which is false for a node from another window.
const isNode = (target: EventTarget | null): target is Node =>
  !!target && 'nodeType' in target

/** What Radix passes `onInteractOutside`, `onPointerDownOutside`, and `onFocusOutside`. */
export interface OutsideInteractionEvent {
  detail: { originalEvent: Event }
  preventDefault: () => void
}

/**
 * An outside-interaction handler that cancels the dismissal when the press or
 * focus behind it landed inside `insideRef`.
 *
 * Pass it to a Radix popover or menu's `onInteractOutside`, or to
 * `onPointerDownOutside` or `onFocusOutside` for one kind alone. A press counts
 * by where it landed when it happened, so one on something its own click
 * removes, like a chip's remove button, still counts as inside: Radix can
 * report a popover's outside press only after that click, once what it landed
 * on is gone. The handler keeps its identity as long as `insideRef` does.
 *
 * @example
 * ```tsx
 * const fieldRef = useRef<HTMLDivElement>(null)
 * const keepOpenInField = useInsideKeepsOpen(fieldRef)
 *
 * return (
 *   <Popover.Root open={open} onOpenChange={setOpen}>
 *     <Popover.Anchor ref={fieldRef}>{chipsAndInput}</Popover.Anchor>
 *     <Popover.Content onInteractOutside={keepOpenInField}>
 *       {suggestions}
 *     </Popover.Content>
 *   </Popover.Root>
 * )
 * ```
 */
export const useInsideKeepsOpen = (
  insideRef: React.RefObject<Element | null>
) => {
  const wasPressInsideRef = useRef(false)

  useEffect(() => {
    const onPointerDown = (e: PointerEvent) => {
      wasPressInsideRef.current =
        isNode(e.target) && !!insideRef.current?.contains(e.target)
    }
    // Radix listens on the popover's own document, so a field in another window needs the same.
    const ownerDocument = insideRef.current?.ownerDocument ?? document
    // Capture, so a press is noted before anything it lands on can act on it.
    ownerDocument.addEventListener('pointerdown', onPointerDown, true)
    return () =>
      ownerDocument.removeEventListener('pointerdown', onPointerDown, true)
  }, [insideRef])

  return useCallback(
    (event: OutsideInteractionEvent) => {
      const { originalEvent } = event.detail
      const { target } = originalEvent
      // Focus is reported as it moves, while its target is still in place.
      const isInside =
        originalEvent.type === 'pointerdown'
          ? wasPressInsideRef.current
          : isNode(target) && !!insideRef.current?.contains(target)
      if (isInside) event.preventDefault()
    },
    [insideRef]
  )
}
