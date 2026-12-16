/**
 * @fileoverview Event listeners that come off together.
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
 * Adds listeners to `target` that all come off with one `abort()`, so a
 * cleanup can't miss one or remove it with options that don't match.
 *
 * `listen(type, listener)` adds one with `options`, typing its event by what
 * `target` is: the window, a document, an HTML element, `visualViewport`, or
 * `document.fonts`, with an event name the target doesn't fire a type error.
 * Any other target's events are plain `Event`s. `signal` lets a listener added
 * another way, as on a second target, come off with the rest. Works outside
 * React, where `abort` doubles as an unsubscribe.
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
