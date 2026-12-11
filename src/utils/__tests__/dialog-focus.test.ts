import { mockMatchMedia } from '@/test-support'
import {
  focusAndScrollTo,
  focusDialogItself,
  leaveTextField,
} from '../dialog-focus'

/** Puts a dialog holding a text field in the document. */
const createDialogWithField = () => {
  document.body.innerHTML =
    '<div role="dialog" tabindex="-1"><input aria-label="Name"></div><button>Behind</button>'
  return {
    dialog: document.querySelector<HTMLElement>('[role="dialog"]'),
    field: document.querySelector('input'),
  }
}

describe('focusDialogItself', () => {
  it('focuses the box it was dispatched on, cancelling what Radix would focus', () => {
    const { dialog } = createDialogWithField()
    dialog?.addEventListener('focus.autoFocus', focusDialogItself)
    const EVENT = new Event('focus.autoFocus', { cancelable: true })

    dialog?.dispatchEvent(EVENT)

    expect(EVENT.defaultPrevented).toBe(true)
    expect(document.activeElement).toBe(dialog)
  })
})

describe('leaveTextField', () => {
  it('moves focus from a text field onto its dialog, and says so', () => {
    const { dialog, field } = createDialogWithField()
    field?.focus()

    expect(leaveTextField()).toBe(true)
    expect(document.activeElement).toBe(dialog)
  })

  it('leaves focus alone when no text field has it', () => {
    createDialogWithField()
    const behind = document.querySelector('button')
    behind?.focus()

    expect(leaveTextField()).toBe(false)
    expect(document.activeElement).toBe(behind)
  })
})

describe('focusAndScrollTo', () => {
  const dispatchAutoFocus = (
    dialog: HTMLElement | null,
    id: string,
    options?: Parameters<typeof focusAndScrollTo>[1]
  ) => {
    dialog?.addEventListener('focus.autoFocus', focusAndScrollTo(id, options))
    const event = new Event('focus.autoFocus', { cancelable: true })
    dialog?.dispatchEvent(event)
    return event
  }

  it('focuses the element with the id, cancelling what Radix would focus', () => {
    const { dialog } = createDialogWithField()
    dialog?.insertAdjacentHTML('beforeend', '<p id="target" tabindex="-1"></p>')

    const event = dispatchAutoFocus(dialog, 'target')

    expect(event.defaultPrevented).toBe(true)
    expect(document.activeElement?.id).toBe('target')
  })

  it("leaves Radix's choice when the id is outside the dialog or missing", () => {
    for (const id of [
      // In the page, but not in this dialog
      'outside',
      // Nowhere at all
      'missing',
    ]) {
      const { dialog } = createDialogWithField()
      document.body.insertAdjacentHTML(
        'beforeend',
        '<p id="outside" tabindex="-1"></p>'
      )

      expect(dispatchAutoFocus(dialog, id).defaultPrevented, id).toBe(false)
    }
  })

  describe('with a scroll delay', () => {
    const SCROLL_DELAY_MS = 400

    /** Opens a dialog on its target with the delay, spying on its scrolls. */
    const createDelayedOpen = () => {
      vi.useFakeTimers()
      const { dialog } = createDialogWithField()
      dialog?.insertAdjacentHTML(
        'beforeend',
        '<p id="target" tabindex="-1"></p>'
      )
      const scrollTo = vi.fn()
      if (dialog) dialog.scrollTo = scrollTo
      dispatchAutoFocus(dialog, 'target', { scrollDelayMs: SCROLL_DELAY_MS })
      return { scrollTo }
    }

    it('focuses straight away and glides there once the delay is up', () => {
      mockMatchMedia(() => false)
      const { scrollTo } = createDelayedOpen()

      // Focused already, while the dialog still shows its top
      expect(document.activeElement?.id).toBe('target')
      vi.advanceTimersByTime(SCROLL_DELAY_MS - 1)
      expect(scrollTo).not.toHaveBeenCalled()

      vi.advanceTimersByTime(1)
      expect(scrollTo).toHaveBeenCalledWith(
        expect.objectContaining({ behavior: 'smooth' })
      )
    })

    it('jumps instead for a user who prefers reduced motion', () => {
      mockMatchMedia((query) => query.includes('prefers-reduced-motion'))
      const { scrollTo } = createDelayedOpen()

      vi.advanceTimersByTime(SCROLL_DELAY_MS)

      expect(scrollTo).toHaveBeenCalledWith(
        expect.objectContaining({ behavior: 'instant' })
      )
    })
  })
})
