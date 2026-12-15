import { hasMovedPast, type MoveThreshold } from '../gesture'

const FROM = { x: 100, y: 100 }

describe('hasMovedPast', () => {
  it('measures a number as the distance moved in any direction', () => {
    // 6 across and 8 down is 10 in all, so it's past a threshold of 9, not 10.
    const to = { x: 106, y: 108 }

    expect(hasMovedPast(FROM, to, 10), 'within').toBe(false)
    expect(hasMovedPast(FROM, to, 9), 'past').toBe(true)
  })

  it('measures a named axis on its own, either way along it, leaving the other unbounded', () => {
    const threshold = { y: 10 } satisfies MoveThreshold

    expect(hasMovedPast(FROM, { x: 100, y: 89 }, threshold), 'up').toBe(true)
    expect(hasMovedPast(FROM, { x: 100, y: 111 }, threshold), 'down').toBe(true)
    expect(
      hasMovedPast(FROM, { x: 900, y: 105 }, threshold),
      'far across, on the axis left out'
    ).toBe(false)
  })
})
