import { turnWheel } from '../gesture-events'

describe('turnWheel', () => {
  it("keeps the `clientX` and `ctrlKey` a test DOM's WheelEvent drops", () => {
    const target = document.body.appendChild(document.createElement('div'))
    const seen: Pick<WheelEvent, 'clientX' | 'deltaY' | 'ctrlKey'>[] = []
    target.addEventListener('wheel', ({ clientX, deltaY, ctrlKey }) =>
      seen.push({ clientX, deltaY, ctrlKey })
    )

    turnWheel(target, 120, -10, { ctrlKey: true })

    expect(seen).toEqual([{ clientX: 120, deltaY: -10, ctrlKey: true }])
  })
})
