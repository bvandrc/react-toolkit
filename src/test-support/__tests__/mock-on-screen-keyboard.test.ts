import { mockOnScreenKeyboard } from '../mock-on-screen-keyboard'

describe('mockOnScreenKeyboard', () => {
  it('starts closed, on a page as tall as the window, which happy-dom leaves at 0', () => {
    vi.stubGlobal('innerHeight', 800)

    mockOnScreenKeyboard()

    expect(document.documentElement.clientHeight).toBe(800)
    expect(window.visualViewport).toMatchObject({ height: 800, scale: 1 })
  })

  it('shrinks the visual viewport, not the page, as it opens, and gives it back as it closes', () => {
    const keyboard = mockOnScreenKeyboard({ pageHeight: 800 })
    const onResize = vi.fn()
    window.visualViewport?.addEventListener('resize', onResize)

    keyboard.open(300)
    expect(window.visualViewport, 'open').toMatchObject({ height: 500 })
    expect(document.documentElement.clientHeight, 'page while open').toBe(800)

    keyboard.close()
    expect(window.visualViewport, 'closed').toMatchObject({ height: 800 })
    expect(onResize).toHaveBeenCalledTimes(2)
  })
})
