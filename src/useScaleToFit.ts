/**
 * @fileoverview Hook that shrinks content taller than its container until it
 * fits, so a whole page can stay on one screen.
 */

import { useState } from 'react'
import { useIsomorphicLayoutEffect } from 'usehooks-ts'

export type ScaleToFitOptions = {
  /** The box to fit in. Its own height mustn't depend on its content, and it should scroll vertically, for when `minScale` leaves content still too tall. */
  containerRef: React.RefObject<HTMLElement | null>
  /** The container's child that gets scaled. Give it `min-height: 100%` to have flexible space inside it share out any spare height. */
  contentRef: React.RefObject<HTMLElement | null>
  /** The smallest it may shrink to, below which the container scrolls instead. Defaults to `0`, which always fits. */
  minScale?: number
}

/**
 * The style that shrinks content to its container's height, or `undefined`
 * while it already fits.
 *
 * It scales the content as a whole, width and text included, from the top
 * center. It measures before the browser paints, and again whenever either
 * element's size changes. Browser zoom is countered too, until `minScale`.
 *
 * @example
 * ```tsx
 * const containerRef = useRef<HTMLDivElement>(null)
 * const contentRef = useRef<HTMLDivElement>(null)
 * const style = useScaleToFit({ containerRef, contentRef, minScale: 0.6 })
 *
 * return (
 *   <div ref={containerRef} className="h-dvh overflow-x-hidden overflow-y-auto">
 *     <div ref={contentRef} className="min-h-full" style={style}>
 *       {page}
 *     </div>
 *   </div>
 * )
 * ```
 */
export const useScaleToFit = ({
  containerRef,
  contentRef,
  minScale = 0,
}: ScaleToFitOptions): React.CSSProperties | undefined => {
  const [fit, setFit] = useState({ scale: 1, trim: 0 })

  useIsomorphicLayoutEffect(() => {
    const container = containerRef.current
    const content = contentRef.current
    if (!(container && content)) {
      return
    }
    const measure = () => {
      // `offsetHeight` ignores transforms, so this is the unscaled height.
      const height = content.offsetHeight
      if (!height) {
        return
      }
      const scale = Math.max(
        minScale,
        Math.min(1, container.clientHeight / height)
      )
      // A transform leaves the layout box full size, so the difference is
      // taken back off or the container would still scroll by it.
      const trim = height * (1 - scale)
      setFit((last) =>
        last.scale === scale && last.trim === trim ? last : { scale, trim }
      )
    }
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(container)
    observer.observe(content)
    return () => observer.disconnect()
  }, [containerRef, contentRef, minScale])

  return fit.scale < 1
    ? {
        transform: `scale(${fit.scale})`,
        transformOrigin: 'top center',
        marginBottom: -fit.trim,
      }
    : undefined
}
