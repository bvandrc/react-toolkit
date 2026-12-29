/**
 * @fileoverview Hook for a Radix tooltip that a tap, click, or activation of
 * its trigger toggles, on top of hover and keyboard focus opening it.
 */

import { useCallback, useMemo, useRef } from 'react'

import { usePressToggle } from './usePressToggle'
import { useTooltipFocusOpen } from './useTooltipFocusOpen'

/**
 * Props for a Radix tooltip that activating its trigger toggles, so it reaches
 * phones too, where a Radix tooltip never opens.
 *
 * `usePressToggle` and `useTooltipFocusOpen` put together: the first click or
 * key keeps open a tooltip that hover or focus opened, and the next closes it.
 *
 * - Spread `rootProps` on the tooltip's root, and close it through
 *   `rootProps.onOpenChange(false)`.
 * - Spread `triggerProps` on its trigger. One with a click handler of its own
 *   calls `triggerProps.onClick` from it, and leaves the event uncancelled:
 *   Radix's own click handler has to run, to stop a hover open still waiting
 *   out its delay.
 *
 * For a trigger with no job of its own, like a "?" icon. One inside a link or
 * control wants `usePressToggle`'s `pointerTypes` instead.
 *
 * `rootProps.onOpenChange` and `triggerProps` keep their identity across
 * renders.
 *
 * @example
 * ```tsx
 * // Like any Radix tooltip, it needs a `Tooltip.Provider` above it.
 * const { rootProps, triggerProps } = useTooltipPressToggle()
 *
 * return (
 *   <Tooltip.Root {...rootProps}>
 *     <Tooltip.Trigger aria-label="More info" {...triggerProps}>
 *       ⓘ
 *     </Tooltip.Trigger>
 *     <Tooltip.Content>{hint}</Tooltip.Content>
 *   </Tooltip.Root>
 * )
 * ```
 */
export const useTooltipPressToggle = () => {
  const { isActive, setIsActive, triggerProps: pressProps } = usePressToggle()

  // Set for the length of a click, when a close is Radix's own.
  const isClickingRef = useRef(false)

  const onOpenChange = useCallback(
    (next: boolean) => {
      // Radix closes a tooltip on any click of its trigger. That's ignored
      // rather than skipped by cancelling the click, since it's also what
      // stops Radix's hover delay. Left running, the delay would end after the
      // click and count the tooltip as one hover opened, which the next click
      // keeps open.
      if (!next && isClickingRef.current) return
      setIsActive(next)
    },
    [setIsActive]
  )
  const { rootProps, focusProps } = useTooltipFocusOpen(isActive, onOpenChange)

  const triggerProps = useMemo(
    () => ({
      ...pressProps,
      ...focusProps,
      onClick: (event: React.MouseEvent<HTMLElement>) => {
        pressProps.onClick(event)
        // Radix's trigger runs the handler it's given before its own close, in
        // the same call. That close still lets go of a focus open, so the press
        // takes over from it.
        isClickingRef.current = true
        queueMicrotask(() => {
          isClickingRef.current = false
        })
      },
    }),
    [pressProps, focusProps]
  )

  return { rootProps, triggerProps }
}
