import { exceedsMoveThreshold, type MoveThreshold } from '../gesture'

const FROM = { x: 100, y: 100 }

describe('exceedsMoveThreshold', () => {
  it('measures a number as the distance moved in any direction', () => {
    // 6 across and 8 down is 10 in all, so it's past a threshold of 9, not 10.
    const TO = { x: 106, y: 108 }

    expect(exceedsMoveThreshold(FROM, TO, 10), 'within').toBe(false)
    expect(exceedsMoveThreshold(FROM, TO, 9), 'past').toBe(true)
  })

  it('measures a named axis on its own, either way along it, leaving the other unbounded', () => {
    const THRESHOLD = { y: 10 } satisfies MoveThreshold

    expect(exceedsMoveThreshold(FROM, { x: 100, y: 89 }, THRESHOLD), 'up').toBe(
      true
    )
    expect(
      exceedsMoveThreshold(FROM, { x: 100, y: 111 }, THRESHOLD),
      'down'
    ).toBe(true)
    expect(
      exceedsMoveThreshold(FROM, { x: 900, y: 105 }, THRESHOLD),
      'far across, on the axis left out'
    ).toBe(false)
  })
})
