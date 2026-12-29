/**
 * @fileoverview Hook for whether a line of text is cut short, measuring again
 * as its width changes.
 */

import { useState } from 'react'
import { useIsomorphicLayoutEffect } from 'usehooks-ts'

import { useOnFitChange } from './useOnFitChange'
import { getIsOverflowing } from './utils'

/**
 * Whether the text in `textRef`'s element is cut short, because it runs wider
 * than the element. For showing the whole text some other way only where it's
 * needed, like in a tooltip.
 *
 * The element keeps its text on one line and hides what overflows it, as
 * Tailwind's `truncate` does. A change of `textRef` to another element isn't
 * noticed, so keep the same one mounted whether or not the text is cut short.
 *
 * It measures before the browser paints, on mount and after every render of the
 * component that calls it, and again whenever the element's width changes or a
 * font loads.
 *
 * @example
 * ```tsx
 * const nameRef = useRef<HTMLSpanElement>(null)
 * const isTruncated = useIsTruncated(nameRef)
 *
 * return (
 *   <InfoTooltip content={name} disabled={!isTruncated}>
 *     <span ref={nameRef} className="truncate">{name}</span>
 *   </InfoTooltip>
 * )
 * ```
 */
export const useIsTruncated = (
  textRef: React.RefObject<HTMLElement | null>
): boolean => {
  const [isTruncated, setIsTruncated] = useState(false)

  const measure = () => {
    if (textRef.current) {
      setIsTruncated(getIsOverflowing(textRef.current))
    }
  }
  // Checked after every commit, since new text can overflow without a resize.
  useIsomorphicLayoutEffect(measure)
  useOnFitChange(textRef, measure)

  return isTruncated
}
