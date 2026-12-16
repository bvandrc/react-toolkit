/**
 * @fileoverview Calls back when what fits in an element may have changed, for
 * the package's own fitting hooks; not exported from the package.
 */

import { useIsomorphicLayoutEffect } from 'usehooks-ts'

import { useLatestRef } from './useLatestRef'

/** What changed: the element's width, or a font that changes how wide its content runs. */
export type FitChange = 'wider' | 'narrower' | 'fontLoaded'

/**
 * Calls `onChange` each time `ref`'s element gets wider or narrower, or a font
 * finishes loading, while `isEnabled`.
 *
 * Only a change of width counts, so a fitting hook can change the element's
 * height without calling itself back. `onChange` may change between renders.
 */
export const useOnFitChange = (
  ref: React.RefObject<HTMLElement | null>,
  onChange: (change: FitChange) => void,
  isEnabled = true
) => {
  const onChangeRef = useLatestRef(onChange)
  useIsomorphicLayoutEffect(() => {
    const element = ref.current
    if (!(isEnabled && element)) {
      return
    }
    let width = element.offsetWidth
    const observer = new ResizeObserver(() => {
      const newWidth = element.offsetWidth
      if (newWidth === width) {
        return
      }
      const change = newWidth < width ? 'narrower' : 'wider'
      width = newWidth
      onChangeRef.current(change)
    })
    observer.observe(element)
    // A font that loads late changes how wide content runs, whenever it starts
    // loading. Not every DOM has `document.fonts`.
    const fonts = document.fonts as FontFaceSet | undefined
    const controller = new AbortController()
    fonts?.addEventListener(
      'loadingdone',
      () => onChangeRef.current('fontLoaded'),
      { signal: controller.signal }
    )
    return () => {
      observer.disconnect()
      controller.abort()
    }
  }, [ref, isEnabled, onChangeRef])
}
