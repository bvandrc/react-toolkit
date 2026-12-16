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
