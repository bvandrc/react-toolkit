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
    const event = new Event('focus.autoFocus', { cancelable: true })

    dialog?.dispatchEvent(event)

    expect(event.defaultPrevented).toBe(true)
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

  it('moves focus onto an alert dialog the same way', () => {
    const { dialog, field } = createDialogWithField()
    dialog?.setAttribute('role', 'alertdialog')
    field?.focus()

    leaveTextField()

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

  it('focuses the dialog itself when the element cannot take focus', () => {
    const { dialog } = createDialogWithField()
    dialog?.insertAdjacentHTML('beforeend', '<p id="target"></p>')
    const target = document.getElementById('target')
    // A browser won't focus a paragraph with no `tabIndex`, where happy-dom
    // would
    if (target) target.focus = () => undefined

    dispatchAutoFocus(dialog, 'target')

    expect(document.activeElement).toBe(dialog)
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

    // Where the target sits in the box, and the box's top padding, which
    // happy-dom leaves at 0 for want of layout.
    const TARGET_OFFSET_PX = 500
    const PADDING_TOP_PX = 24

    /**
     * Opens a dialog on its target with the delay, spying on its scrolls.
     * The target sits `TARGET_OFFSET_PX` down the box.
     */
    const createDelayedOpen = () => {
      vi.useFakeTimers()
      const { dialog } = createDialogWithField()
      if (!dialog) throw new Error('No dialog')
      dialog.style.paddingTop = `${PADDING_TOP_PX}px`
      dialog.insertAdjacentHTML(
        'beforeend',
        '<p id="target" tabindex="-1"></p>'
      )
      const target = document.getElementById('target')
      if (!target) throw new Error('No target')
      Object.defineProperties(target, {
        offsetTop: { value: TARGET_OFFSET_PX },
        offsetParent: { value: dialog },
      })
      const scrollTo = vi.fn()
      dialog.scrollTo = scrollTo
      dispatchAutoFocus(dialog, 'target', { scrollDelayMs: SCROLL_DELAY_MS })
      return { dialog, scrollTo }
    }

    it('focuses straight away and glides there once the delay is up', () => {
      mockMatchMedia(() => false)
      const { scrollTo } = createDelayedOpen()

      // Focused already, while the dialog still shows its top
      expect(document.activeElement?.id).toBe('target')
      vi.advanceTimersByTime(SCROLL_DELAY_MS - 1)
      expect(scrollTo).not.toHaveBeenCalled()

      vi.advanceTimersByTime(1)
      expect(scrollTo).toHaveBeenCalledWith({
        // The target's offset, less the padding left above it
        top: TARGET_OFFSET_PX - PADDING_TOP_PX,
        behavior: 'smooth',
      })
    })

    it('stays put once the user moves around the dialog first', () => {
      mockMatchMedia(() => false)
      for (const type of ['wheel', 'touchstart', 'pointerdown', 'keydown']) {
        const { dialog, scrollTo } = createDelayedOpen()

        dialog.dispatchEvent(new Event(type))
        vi.advanceTimersByTime(SCROLL_DELAY_MS)

        expect(scrollTo, type).not.toHaveBeenCalled()
      }
    })

    it('jumps instead for a user who prefers reduced motion', () => {
      mockMatchMedia((query) => query.includes('prefers-reduced-motion'))

      const { dialog, scrollTo } = createDelayedOpen()

      vi.advanceTimersByTime(SCROLL_DELAY_MS)

      expect(scrollTo).not.toHaveBeenCalled()
      expect(dialog.scrollTop).toBe(TARGET_OFFSET_PX - PADDING_TOP_PX)
    })
  })
})
