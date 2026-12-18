/**
 * @fileoverview Hook that places a Radix popover above or below its anchor by
 * the room on each side, and keeps it there while its own size changes.
 */

import { useState } from 'react'
import { useEventListener, useIsomorphicLayoutEffect } from 'usehooks-ts'

import { useVisualViewportListener } from './useVisualViewportListener'

const SIDES = ['top', 'right', 'bottom', 'left'] as const

/** A side of its anchor a Radix popover or menu can be placed on. */
export type PopoverSide = (typeof SIDES)[number]

/** The sides of its anchor a Radix popover or menu can be placed on. */
export const POPOVER_SIDES: ReadonlySet<PopoverSide> = new Set(SIDES)

// Room for about six rows of a list, below which it goes above instead, where
// there's more.
const ENOUGH_ROOM_BELOW_PX = 240

/** Below, unless the room there is short and there's more above. */
const getRoomierSide = (anchor: HTMLElement): 'top' | 'bottom' => {
  const { top, bottom } = anchor.getBoundingClientRect()
  // The part of the page on screen, which a phone's keyboard shrinks.
  const viewport = window.visualViewport
  const visibleTop = viewport?.offsetTop ?? 0
  const visibleBottom = visibleTop + (viewport?.height ?? window.innerHeight)
  const roomBelow = visibleBottom - bottom
  const roomAbove = top - visibleTop
  return roomBelow < ENOUGH_ROOM_BELOW_PX && roomAbove > roomBelow
    ? 'top'
    : 'bottom'
}

/**
 * Props for a Radix popover or menu's content that place it below its anchor,
 * or above where the room below is short and there's more above, and keep it
 * there while its own size changes.
 *
 * For content that grows and shrinks as it's used, like suggestions narrowing
 * as a field is typed into. Radix places it wherever it fits at its size of
 * the moment, so a list narrowed to one item drops below the field into
 * whatever room is left, and stays squeezed there as it grows again. This
 * chooses again as it opens and as the room changes -- a phone's keyboard
 * opening or closing, the page scrolling -- never as the content resizes. The
 * content still caps itself to `--radix-popover-content-available-height` on
 * that side, if it uses that.
 *
 * Spread the result after any `side` of your own, which it overrides while
 * open.
 *
 * Radix has no option for this yet; if it gains one, this can go:
 * https://github.com/radix-ui/primitives/issues/4394
 *
 * @example
 * ```tsx
 * const anchorRef = useRef<HTMLInputElement>(null)
 * const keptSide = useKeptPopoverSide(anchorRef, open)
 *
 * return (
 *   <Popover.Content {...keptSide}>{suggestions}</Popover.Content>
 * )
 * ```
 */
export const useKeptPopoverSide = (
  anchorRef: React.RefObject<HTMLElement | null>,
  open: boolean
): { side?: PopoverSide; avoidCollisions: boolean } => {
  const [side, setSide] = useState<PopoverSide | null>(null)
  if (!open && side) setSide(null)

  const choose = () => {
    const anchor = anchorRef.current
    if (open && anchor) setSide(getRoomierSide(anchor))
  }
  // Before paint, so it never shows on the side Radix would have picked.
  useIsomorphicLayoutEffect(choose, [open])
  useVisualViewportListener('resize', choose)
  useVisualViewportListener('scroll', choose)
  // Captured, to hear a scrolling container the anchor sits in.
  useEventListener('scroll', choose, undefined, {
    capture: true,
    passive: true,
  })

  // Collisions moving it are what would take it to the other side.
  return side ? { side, avoidCollisions: false } : { avoidCollisions: true }
}
