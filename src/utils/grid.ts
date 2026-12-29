/**
 * @fileoverview Up and down arrow keys for a grid of focusable items, by where
 * the items sit on screen rather than by how the markup nests them.
 */

/** How far up or down each key moves. */
const ROW_STEPS = { ArrowUp: -1, ArrowDown: 1 } as const

/** Whether `key` is one `ROW_STEPS` moves on. */
const isRowKey = (key: string): key is keyof typeof ROW_STEPS =>
  // No key a keydown reports is named like an Object method, so `in` is safe.
  key in ROW_STEPS

/** The keydown fields `navigateGrid` reads: a DOM event and a React one both fit. */
export interface GridKeyEvent {
  key: string
  altKey: boolean
  ctrlKey: boolean
  metaKey: boolean
  shiftKey: boolean
  currentTarget: EventTarget | null
  preventDefault: () => void
}

export interface NavigateGridOptions {
  /** A selector for the grid's own element, as the nearest ancestor the key's item matches. */
  container: string
  /** A selector for the items to move between, matched inside `container`. Leave out ones that can't take focus, like `:not([disabled])`. */
  items: string
  /** Clicks the item reached as well as focusing it, as a radio group's own arrow keys pick what they reach. */
  click?: boolean
}

/**
 * Moves focus from the item a keydown is on to the one below it on ArrowDown,
 * or above it on ArrowUp: the item in the nearest row that way whose middle
 * is closest across, so a shorter row's last item takes what's past its end.
 * Returns the item reached, or `null`.
 *
 * Pass it the keydown of each item. Rows are found from where items sit on
 * screen, so a grid whose column count changes with its width, or whose rows
 * are split by headings, works without the markup saying where a row ends.
 * An up or down key is swallowed even at the grid's edge, where nothing moves,
 * so a roving focus around it, like a Radix radio group's, doesn't step to the
 * next item instead. Other keys, and arrows held with a modifier, are left
 * alone. Items that take up no room, like hidden ones, are passed over.
 *
 * @example
 * ```tsx
 * <RadioGroup.Item
 *   onKeyDown={(e) =>
 *     navigateGrid(e, { container: '[role="radiogroup"]', items: '[role="radio"]', click: true })
 *   }
 * />
 * ```
 */
export const navigateGrid = (
  event: GridKeyEvent,
  { container, items, click }: NavigateGridOptions
) => {
  const step = isRowKey(event.key) ? ROW_STEPS[event.key] : undefined
  const from = event.currentTarget
  // A modified arrow is someone else's shortcut, as Radix's roving focus leaves it.
  const isModified =
    event.altKey || event.ctrlKey || event.metaKey || event.shiftKey
  if (!(step && from instanceof HTMLElement) || isModified) return null
  const grid = from.closest(container)
  if (!grid) return null
  event.preventDefault()

  const at = from.getBoundingClientRect()
  const middleOf = (rect: DOMRect) => rect.left + rect.width / 2
  // Past `from`'s middle the way it moves: in a row that way, not its own.
  const isPast = (rect: DOMRect) =>
    step > 0
      ? rect.top > at.top + at.height / 2
      : rect.bottom < at.bottom - at.height / 2
  const candidates = [...grid.querySelectorAll<HTMLElement>(items)]
    .filter((item) => item !== from)
    .map((item) => ({ item, rect: item.getBoundingClientRect() }))
    // A hidden item measures as an empty box at the top left, which would
    // read as a row above everything.
    .filter(({ rect }) => (rect.width || rect.height) && isPast(rect))
  if (!candidates.length) return null

  // The nearest row's edge, then every item level with it, within half
  // `from`'s height, so a row of items a little out of line still counts.
  const edgeOf = (rect: DOMRect) => (step > 0 ? rect.top : rect.bottom)
  const nearest = candidates
    .map(({ rect }) => edgeOf(rect))
    .reduce((a, b) => (step > 0 ? Math.min(a, b) : Math.max(a, b)))
  const row = candidates.filter(
    ({ rect }) => Math.abs(edgeOf(rect) - nearest) < at.height / 2
  )
  const { item: next } = row.reduce((best, candidate) =>
    Math.abs(middleOf(candidate.rect) - middleOf(at)) <
    Math.abs(middleOf(best.rect) - middleOf(at))
      ? candidate
      : best
  )

  next.focus()
  if (click) next.click()
  return next
}
