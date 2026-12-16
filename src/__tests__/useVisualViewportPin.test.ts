import { useRef, useState } from 'react'
import { act, fireEvent, renderHook } from '@testing-library/react'

import {
  mockScrollLayout,
  mockVisualViewport,
  touchAndMove,
} from '@/test-support'
import { useVisualViewportPin } from '../useVisualViewportPin'

beforeEach(() => {
  vi.spyOn(window, 'scrollTo').mockImplementation(() => {
    // happy-dom does not implement native scrolling.
  })
})

/** Toggling `enabled` from the test drives the hook's own `enabled` param. */
const renderPin = () =>
  renderHook(() => {
    const ref = useRef<HTMLDivElement | null>(null)
    const [enabled, setEnabled] = useState(false)
    const setRef = useVisualViewportPin(ref, enabled)
    return { ref, setRef, setEnabled }
  })

/** Renders the pin enabled, with a fresh element attached. */
const renderPinnedEl = () => {
  const { result } = renderPin()
  act(() => result.current.setEnabled(true))
  const el = document.createElement('div')
  act(() => result.current.setRef(el))
  return { result, el }
}

describe('useVisualViewportPin', () => {
  it('pins the element to the visual viewport on attach', () => {
    mockVisualViewport({ offsetTop: 48, height: 800 })

    const { el } = renderPinnedEl()

    expect(el.style).toMatchObject({
      transform: 'translateY(48px)',
      height: '800px',
    })
  })

  it('repositions on a visual-viewport scroll, e.g. under pinch zoom', () => {
    const viewport = mockVisualViewport({ offsetTop: 48, height: 800 })
    const { el } = renderPinnedEl()

    viewport.change({ offsetTop: 72 }, 'scroll')

    expect(el.style.transform).toBe('translateY(72px)')
  })

  it('shrinks to the visual viewport height when the keyboard opens', () => {
    const viewport = mockVisualViewport({ height: 900 })
    const { el } = renderPinnedEl()

    // Keyboard opens: the visual viewport shrinks, the layout viewport does not.
    viewport.change({ height: 500 }, 'resize')

    expect(el.style.height).toBe('500px')
  })

  it('does nothing while disabled', () => {
    const viewport = mockVisualViewport({ offsetTop: 48, height: 800 })
    const { result } = renderPin()
    const el = document.createElement('div')
    act(() => result.current.setRef(el))

    viewport.change({ offsetTop: 72 }, 'scroll')

    expect(el.style).toMatchObject({ transform: '', height: '' })
  })

  it('clears the outgoing node when detached while still enabled', () => {
    mockVisualViewport({ offsetTop: 48, height: 800 })
    const { result, el } = renderPinnedEl()

    // The node detaches (e.g. React nulling the ref ahead of an unmount)
    // before `enabled` itself flips, so the effect cleanup alone wouldn't
    // still have this node to reset.
    act(() => result.current.setRef(null))

    expect(el.style).toMatchObject({ transform: '', height: '' })
  })

  it('clears its positioning once disabled again', () => {
    mockVisualViewport({ offsetTop: 48, height: 800 })
    const { result, el } = renderPinnedEl()

    act(() => result.current.setEnabled(false))

    expect(el.style).toMatchObject({ transform: '', height: '' })
  })

  describe('with a field to type in', () => {
    /**
     * Renders the pin enabled on a sheet in the page holding a scroll area
     * with a text input, plus a button to leave it for.
     */
    const renderSheet = () => {
      const { result, el } = renderPinnedEl()
      const scrollArea = el.appendChild(document.createElement('div'))
      scrollArea.style.overflowY = 'auto'
      const field = scrollArea.appendChild(document.createElement('input'))
      const button = el.appendChild(document.createElement('button'))
      document.body.appendChild(el)
      return { result, el, scrollArea, field, button }
    }

    /** Where a touch in these cases starts. */
    const FINGER = { clientX: 50, clientY: 300 }

    /** A one-finger touch on `target` that moves `distance` px up, then lifts, returning whether the touchend went uncancelled. */
    const touch = (target: Element, distance = 0) => {
      touchAndMove(target, FINGER, {
        ...FINGER,
        clientY: FINGER.clientY - distance,
      })
      return fireEvent.touchEnd(target, { touches: [] })
    }

    it('focuses a tapped text input itself, so iOS has no page to scroll to it', () => {
      mockVisualViewport({ height: 800 })
      const { field } = renderSheet()
      const focus = vi.spyOn(field, 'focus')

      const isUncancelled = touch(field)

      expect(isUncancelled, "the browser's own focusing").toBe(false)
      expect(focus).toHaveBeenCalledWith({ preventScroll: true })
      expect(field).toHaveFocus()
    })

    it('still clicks the tapped input, whose own click the cancelled touch would lose', () => {
      mockVisualViewport({ height: 800 })
      const { field } = renderSheet()
      const onClick = vi.fn()
      field.addEventListener('click', onClick)

      touch(field)

      expect(onClick).toHaveBeenCalledOnce()
    })

    it('leaves a date input to the browser, which opens its picker from the tap', () => {
      mockVisualViewport({ height: 800 })
      const { field } = renderSheet()
      field.type = 'date'

      expect(touch(field)).toBe(true)
    })

    it('leaves the browser to a drag that ends on a text input', () => {
      mockVisualViewport({ height: 800 })
      const { field } = renderSheet()

      expect(touch(field, 30)).toBe(true)
      expect(field).not.toHaveFocus()
    })

    /** Stands in for the browser's caret lookup, answering with `offset` into `node`. */
    const mockCaretAt = (node: Node, offset: number) => {
      const caretRangeFromPoint = vi.fn(() => {
        const range = document.createRange()
        range.setStart(node, offset)
        return range
      })
      Object.assign(document, { caretRangeFromPoint })
      return caretRangeFromPoint
    }

    afterEach(() => {
      Reflect.deleteProperty(document, 'caretRangeFromPoint')
    })

    describe('on a contenteditable', () => {
      /** Renders the sheet with an editor in its scroll area, holding a paragraph of text. */
      const renderEditor = () => {
        const sheet = renderSheet()
        const editor = sheet.scrollArea.appendChild(
          document.createElement('div')
        )
        editor.contentEditable = 'true'
        const paragraph = editor.appendChild(document.createElement('p'))
        const text = paragraph.appendChild(document.createTextNode('Some text'))
        return { ...sheet, editor, paragraph, text }
      }

      it('focuses it itself, with the caret where the finger landed', () => {
        mockVisualViewport({ height: 800 })
        const { editor, paragraph, text } = renderEditor()
        const caretRangeFromPoint = mockCaretAt(text, 4)

        const isUncancelled = touch(paragraph)

        expect(isUncancelled, "the browser's own focusing").toBe(false)
        expect(caretRangeFromPoint).toHaveBeenCalledWith(
          FINGER.clientX,
          FINGER.clientY
        )
        expect(editor).toHaveFocus()
        expect(getSelection()).toMatchObject({
          anchorNode: text,
          anchorOffset: 4,
          isCollapsed: true,
        })
      })

      it('moves it far above the page while the caret is placed, and back by the next frame', () => {
        mockVisualViewport({ height: 800 })
        const { editor, paragraph, text } = renderEditor()
        editor.style.transform = 'scale(1)'
        mockCaretAt(text, 4)
        const transforms: string[] = []
        editor.addEventListener('focus', () =>
          transforms.push(editor.style.transform)
        )
        vi.useFakeTimers()

        touch(paragraph)
        expect(transforms, 'as it takes focus').toEqual(['translateY(-2000px)'])

        vi.advanceTimersToNextFrame()
        expect(editor.style.transform, 'by the next frame').toBe('scale(1)')
      })

      it('leaves the tap to the browser where it finds no caret in it', () => {
        mockVisualViewport({ height: 800 })
        const { paragraph, button } = renderEditor()
        mockCaretAt(button, 0)

        expect(touch(paragraph)).toBe(true)
      })
    })

    it('leaves a textarea to the browser, which puts its caret where the finger landed', () => {
      mockVisualViewport({ height: 800 })
      const { scrollArea } = renderSheet()
      const textarea = scrollArea.appendChild(
        document.createElement('textarea')
      )
      mockCaretAt(textarea, 0)

      expect(touch(textarea)).toBe(true)
    })

    it('scrolls the focused field into view within its scroll area once the keyboard is up', () => {
      const viewport = mockVisualViewport({ height: 800 })
      const { scrollArea, field } = renderSheet()
      // Above where the keyboard will reach, but off the foot of its area.
      const { scrollTo } = mockScrollLayout(scrollArea, field, {
        top: 600,
        height: 40,
        visibleHeight: 400,
      })
      field.focus()

      viewport.change({ height: 450 }, 'resize')

      // Its foot at the area's: 600 + 40 - 400.
      expect(scrollTo).toHaveBeenCalledWith({ top: 240, behavior: 'smooth' })
    })

    it('grows back as soon as the field is left, before the keyboard is gone', () => {
      const viewport = mockVisualViewport({ height: 800 })
      const { el, field, button } = renderSheet()
      field.focus()
      viewport.change({ height: 450 }, 'resize')

      act(() => button.focus())
      expect(el.style.height, 'left for a button').toBe('')

      // Mid-slide, before the keyboard reports itself gone.
      viewport.change({ height: 600 }, 'scroll')
      expect(el.style.height, 'through a scroll').toBe('')

      viewport.change({ height: 800 }, 'resize')
      expect(el.style.height, 'keyboard gone').toBe('800px')
    })
  })
})
