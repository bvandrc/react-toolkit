import { mockFonts } from '../mock-fonts'

describe('mockFonts', () => {
  it('stands in for `document.fonts`, firing `loadingdone` when a font is reported loaded', () => {
    const loadFont = mockFonts()
    const onLoadingDone = vi.fn()
    document.fonts.addEventListener('loadingdone', onLoadingDone)

    loadFont()

    expect(onLoadingDone).toHaveBeenCalledOnce()
  })
})
