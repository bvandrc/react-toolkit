/**
 * @fileoverview Event listeners that come off together, for the package's own
 * code; not exported from the package.
 */

/** The events `target` fires, by type, for typing a listener on it. */
type EventMapOf<T extends EventTarget> = T extends Window
  ? WindowEventMap
  : T extends Document
    ? DocumentEventMap
    : T extends HTMLElement
      ? HTMLElementEventMap
      : T extends VisualViewport
        ? VisualViewportEventMap
        : T extends FontFaceSet
          ? FontFaceSetEventMap
          : Record<string, Event>

/**
 * Adds listeners to `target` that all come off with one `abort()`.
 *
 * `listen` adds one with `options`. `signal` lets a listener on another target
 * come off with them.
 *
 * @example
 * ```ts
 * useEffect(() => {
 *   const { listen, abort } = createListeners(document, { capture: true })
 *   listen('pointerdown', onPress)
 *   listen('keydown', onKey)
 *   return abort
 * }, [])
 * ```
 */
export const createListeners = <T extends EventTarget>(
  target: T,
  options?: Omit<AddEventListenerOptions, 'signal'>
) => {
  const controller = new AbortController()
  const { signal } = controller
  const listen = <K extends keyof EventMapOf<T> & string>(
    type: K,
    listener: (event: EventMapOf<T>[K]) => void
  ) =>
    // `EventTarget`'s own signature takes any string and a plain `Event`; the
    // map above is what ties the type to its event.
    target.addEventListener(type, listener as EventListener, {
      ...options,
      signal,
    })
  return { listen, signal, abort: () => controller.abort() }
}
