import { createListeners } from '../listeners'

describe('createListeners', () => {
  it('removes every listener it added with one abort', () => {
    const listener = vi.fn()
    const { listen, abort } = createListeners(document)
    listen('pointerdown', listener)
    listen('keydown', listener)
    const dispatchBoth = () => {
      document.dispatchEvent(new Event('pointerdown'))
      document.dispatchEvent(new Event('keydown'))
    }

    dispatchBoth()
    expect(listener).toHaveBeenCalledTimes(2)
    abort()
    dispatchBoth()
    expect(listener).toHaveBeenCalledTimes(2)
  })

  it('adds each listener with the options given', () => {
    const listener = vi.fn()
    const { listen, abort } = createListeners(document, { once: true })
    onTestFinished(abort)
    listen('pointerdown', listener)
    listen('keydown', listener)

    for (const type of ['pointerdown', 'keydown', 'pointerdown', 'keydown']) {
      document.dispatchEvent(new Event(type))
    }
    expect(listener).toHaveBeenCalledTimes(2)
  })

  it('lets a listener on another target come off with the rest, through its signal', () => {
    const listener = vi.fn()
    const { signal, abort } = createListeners(document)
    window.addEventListener('pagehide', listener, { signal })

    window.dispatchEvent(new Event('pagehide'))
    expect(listener).toHaveBeenCalledOnce()
    abort()
    window.dispatchEvent(new Event('pagehide'))
    expect(listener).toHaveBeenCalledOnce()
  })

  it("types each event by what the target fires, and refuses a name it doesn't", () => {
    const { listen, abort } = createListeners(document)
    onTestFinished(abort)
    listen('pointerdown', (event) => {
      expectTypeOf(event).toEqualTypeOf<PointerEvent>()
    })
    // @ts-expect-error `pagehide` fires on the window, not the document.
    listen('pagehide', vi.fn())
  })
})
