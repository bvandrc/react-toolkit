import { createElementAt } from '@/test-support/internal'
import { type NavigateGridOptions, navigateGrid } from '../grid'

const OPTIONS = {
  container: '[role="grid"]',
  items: 'a',
} as const satisfies NavigateGridOptions

/**
 * Creates a grid whose rows are 20px items, 100px wide, each row given as its
 * top and how many items it holds, from the left.
 */
const createGrid = (
  rows: readonly (readonly [top: number, count: number])[]
) => {
  const grid = document.createElement('div')
  grid.setAttribute('role', 'grid')
  document.body.append(grid)
  return rows.map(([top, count]) =>
    Array.from({ length: count }, (_, column) => {
      const item = createElementAt(top, grid, column * 100)
      item.tabIndex = 0
      return item
    })
  )
}

/** Presses `key` on `item`, with `navigateGrid` handling its keydown. */
const pressOn = (
  item: HTMLElement,
  key: string,
  options: NavigateGridOptions = OPTIONS,
  init: KeyboardEventInit = {}
) => {
  let reached: HTMLElement | null = null
  item.addEventListener('keydown', (event) => {
    reached = navigateGrid(event, options)
  })
  item.focus()
  const keydown = new KeyboardEvent('keydown', {
    ...init,
    key,
    cancelable: true,
  })
  item.dispatchEvent(keydown)
  return { reached, prevented: keydown.defaultPrevented }
}

describe('navigateGrid', () => {
  it('moves down to the same column of the next row, focusing it', () => {
    const [top, below] = createGrid([
      [0, 3],
      [30, 3],
    ])

    const { reached, prevented } = pressOn(top[1], 'ArrowDown')

    expect(reached).toBe(below[1])
    expect(document.activeElement).toBe(below[1])
    expect(prevented).toBe(true)
  })

  it("lands on a shorter row's last item from past its end", () => {
    const [top, below] = createGrid([
      [0, 3],
      [30, 1],
    ])

    expect(pressOn(top[2], 'ArrowDown').reached).toBe(below[0])
  })

  it('moves up to the nearest row above, not past it', () => {
    const [, middle, bottom] = createGrid([
      [0, 2],
      [30, 2],
      [80, 2], // a heading's gap above it
    ])

    expect(pressOn(bottom[0], 'ArrowUp').reached).toBe(middle[0])
  })

  it("swallows the key at the grid's edge, moving nothing", () => {
    const [top] = createGrid([[0, 2]])

    const { reached, prevented } = pressOn(top[0], 'ArrowUp')

    expect(reached).toBeNull()
    expect(document.activeElement).toBe(top[0])
    expect(prevented).toBe(true)
  })

  it('leaves other keys alone', () => {
    const [top] = createGrid([
      [0, 2],
      [30, 2],
    ])

    const { reached, prevented } = pressOn(top[0], 'ArrowRight')

    expect(reached).toBeNull()
    expect(prevented).toBe(false)
  })

  it('leaves arrows held with a modifier alone', () => {
    const [top] = createGrid([
      [0, 2],
      [30, 2],
    ])

    expect(
      pressOn(top[0], 'ArrowDown', OPTIONS, { shiftKey: true })
    ).toMatchObject({ reached: null, prevented: false })
  })

  it('passes over a hidden item, which measures as an empty box', () => {
    const [top] = createGrid([[30, 1]])
    const hidden = createElementAt(0, top[0].parentElement ?? document.body)
    vi.mocked(hidden.getBoundingClientRect).mockReturnValue(
      DOMRect.fromRect({})
    )

    expect(pressOn(top[0], 'ArrowUp').reached).toBeNull()
  })

  it('clicks the item reached, when asked to', () => {
    const [top, below] = createGrid([
      [0, 1],
      [30, 1],
    ])
    const onClick = vi.fn()
    below[0].addEventListener('click', onClick)

    pressOn(top[0], 'ArrowDown', { ...OPTIONS, click: true })

    expect(onClick).toHaveBeenCalledOnce()
  })
})
