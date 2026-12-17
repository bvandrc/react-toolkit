/**
 * @fileoverview Hook that keeps a Radix popover on the side of its anchor it
 * first took, while only its own size changes.
 */

import { useEffect, useState } from 'react'

import { useVisualViewportListener } from './useVisualViewportListener'

const SIDES = ['top', 'right', 'bottom', 'left'] as const

/** A side of its anchor a Radix popover or menu can be placed on. */
export type PopoverSide = (typeof SIDES)[number]

/** The sides of its anchor a Radix popover or menu can be placed on. */
export const POPOVER_SIDES: ReadonlySet<PopoverSide> = new Set(SIDES)

const isPopoverSide = (side: string | undefined): side is PopoverSide => {
  // Widened to take any string, as Radix's attribute is.
  const sides: ReadonlySet<string | undefined> = POPOVER_SIDES
  return sides.has(side)
}

/**
 * Props for a Radix popover or menu's content that keep it on the side of its
 * anchor it's on once its own size changes, rather than letting it hop to the
 * other side.
 *
 * For content that grows and shrinks as it's used, like suggestions narrowing
 * as a field is typed into: Radix places it wherever it fits best at its size
 * of the moment, so a list getting shorter can jump from above the field to
 * below it and back. The room around it changing, as a phone's keyboard
 * opening or closing does, lets Radix choose again, as does closing. While a
 * side is kept, the content still caps itself to
 * `--radix-popover-content-available-height` on that side, if it uses that.
 *
 * Spread the result after any `side` of your own, which it overrides only
 * while one is kept.
 *
 * @example
 * ```tsx
 * const contentRef = useRef<HTMLDivElement>(null)
 * const keptSide = useKeptPopoverSide(contentRef, open)
 *
 * return (
 *   <Popover.Content ref={contentRef} {...keptSide}>
 *     {suggestions}
 *   </Popover.Content>
 * )
 * ```
 */
export const useKeptPopoverSide = (
  contentRef: React.RefObject<HTMLElement | null>,
  open: boolean
): { side?: PopoverSide; avoidCollisions: boolean } => {
  const [keptSide, setKeptSide] = useState<PopoverSide | null>(null)
  if (!open && keptSide) setKeptSide(null)
  useVisualViewportListener('resize', () => setKeptSide(null))

  useEffect(() => {
    const content = contentRef.current
    if (!(open && content)) return
    // The first report is the content appearing, which Radix places freely.
    let isFirst = true
    const observer = new ResizeObserver(() => {
      if (isFirst) {
        isFirst = false
        return
      }
      // Radix marks the side it placed the content on.
      const side = content.dataset.side
      if (isPopoverSide(side)) setKeptSide(side)
    })
    observer.observe(content)
    return () => observer.disconnect()
  }, [contentRef, open])

  // Collisions moving it are what would take it to another side.
  return keptSide
    ? { side: keptSide, avoidCollisions: false }
    : { avoidCollisions: true }
}
