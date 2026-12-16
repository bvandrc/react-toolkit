import { mockDocumentFonts } from '../mock-document-fonts'

describe('mockDocumentFonts', () => {
  it('has the `ready` and `status` code reads off a real `document.fonts`', async () => {
    mockDocumentFonts()

    await expect(document.fonts.ready).resolves.toBeUndefined()
    expect(document.fonts.status).toBe('loaded')
  })
})
