/**
 * @fileoverview Hook that swaps a row to a collapsed form of its content while
 * the full form doesn't fit, measuring again as its width changes.
 */

import { useState } from 'react'
import { useIsomorphicLayoutEffect } from 'usehooks-ts'

import { useOnFitChange } from './useOnFitChange'

/** Leeway for the subpixel widths `scrollWidth` and `clientWidth` round. */
const ROUNDING_PX = 1

const getIsOverflowing = (row: HTMLElement) =>
  row.scrollWidth - row.clientWidth > ROUNDING_PX

export type CollapseToFitOptions = {
  /** The row whose full form should fit without overflowing. Its own width mustn't depend on its content, or collapsing would change the width it's judged by. */
  rowRef: React.RefObject<HTMLElement | null>
  /** Whether it may collapse at all. Defaults to `true`. */
  isEnabled?: boolean
}

/**
 * Whether a row should show a collapsed form of its content, because the full
 * form would overflow it.
 *
 * It measures before the browser paints, so a form that doesn't fit never
 * shows, and again whenever the row's width changes or a font loads. While
 * collapsed it can't know the full form's width, so it tries the full form
 * again each time the row widens. Always `false` while `isEnabled` is.
 *
 * @example
 * ```tsx
 * const rowRef = useRef<HTMLDivElement>(null)
 * const isCollapsed = useCollapseToFit({ rowRef })
 *
 * // Every action as its own button while they fit, else one menu of them all.
 * return (
 *   <div ref={rowRef} className="flex flex-1 overflow-hidden">
 *     {isCollapsed ? <ActionsMenu /> : <ActionButtons />}
 *   </div>
 * )
 * ```
 */
export const useCollapseToFit = ({
  rowRef,
  isEnabled = true,
}: CollapseToFitOptions) => {
  const [isCollapsed, setIsCollapsed] = useState(false)
  // Checked after every change to whether it's collapsed, so a try at the full
  // form that overflows collapses before it's painted.
  useIsomorphicLayoutEffect(() => {
    const row = rowRef.current
    if (!isEnabled) {
      setIsCollapsed(false)
    } else if (!isCollapsed && row && getIsOverflowing(row)) {
      setIsCollapsed(true)
    }
  }, [rowRef, isEnabled, isCollapsed])
  useOnFitChange(
    rowRef,
    (change) => {
      const row = rowRef.current
      if (!row) {
        return
      }
      if (!isCollapsed) {
        if (getIsOverflowing(row)) {
          setIsCollapsed(true)
        }
      } else if (change !== 'narrower') {
        // Room may have opened up, so it tries the full form again. A
        // narrower row fits it no better.
        setIsCollapsed(false)
      }
    },
    isEnabled
  )
  return isEnabled && isCollapsed
}
