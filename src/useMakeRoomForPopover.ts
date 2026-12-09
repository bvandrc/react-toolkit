/**
 * @fileoverview Hook that makes room for a popover (a menu, say) taller than
 * the room above and below its trigger, by scrolling the trigger's
 * surroundings to the top of their scroll area as it opens.
 */

import { useCallback } from 'react'

import {
  type ScrollIntoViewHookOptions,
  useScrollIntoView,
} from './useScrollIntoView'
import { findScrollableAncestor, getRoomAround } from './utils'

export interface MakeRoomForPopoverOptions
  extends Pick<ScrollIntoViewHookOptions, 'scrollBehavior'> {
  /** What moves to the top of its scroll area; the trigger itself by default. */
  scrollTarget?: React.RefObject<HTMLElement | null> | undefined
  /**
   * Height the popover takes beyond its content: its gap from the trigger, its borders.
   * @default 0
   */
  extraHeightPx?: number | undefined
}

/**
 * Returns a ref for the popover that, when it mounts too tall to fit above or
 * below `triggerRef`, scrolls `scrollTarget` to the top of its scroll area.
 *
 * A popover that already fits leaves everything where it is. Measures once
 * each time the popover mounts, so one that unmounts while closed (as
 * `@radix-ui`'s do) checks on every open. Never scrolls the page itself: a
 * target whose scroll area is the page has no room to give.
 *
 * @example
 * ```tsx
 * const triggerRef = useRef<HTMLButtonElement>(null)
 * // The menu sits 8px off its trigger.
 * const contentRef = useMakeRoomForPopover(triggerRef, { extraHeightPx: 8 })
 *
 * return (
 *   <DropdownMenu.Root>
 *     <DropdownMenu.Trigger ref={triggerRef}>Options</DropdownMenu.Trigger>
 *     <DropdownMenu.Content ref={contentRef} sideOffset={8}>
 *       {items}
 *     </DropdownMenu.Content>
 *   </DropdownMenu.Root>
 * )
 * ```
 */
export const useMakeRoomForPopover = (
  triggerRef: React.RefObject<HTMLElement | null>,
  {
    scrollTarget,
    extraHeightPx = 0,
    scrollBehavior,
  }: MakeRoomForPopoverOptions = {}
) => {
  const { scrollIntoView } = useScrollIntoView({ scrollBehavior })

  return useCallback(
    (popover: HTMLElement | null) => {
      const trigger = triggerRef.current
      const target = scrollTarget?.current ?? trigger
      if (!popover || !trigger || !target) return
      if (findScrollableAncestor(target) === document.scrollingElement) return
      const { above, below } = getRoomAround(trigger)
      // Its full height, whatever max height the popover is capped to so far.
      const needed = popover.scrollHeight + extraHeightPx
      if (needed > Math.max(above, below)) {
        scrollIntoView(target, 'start')
      }
    },
    [triggerRef, scrollTarget, extraHeightPx, scrollIntoView]
  )
}
