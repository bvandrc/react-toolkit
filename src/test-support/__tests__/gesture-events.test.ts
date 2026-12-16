import {
  dragPointer,
  pinchTrackpad,
  touchAndMove,
  turnWheel,
} from '../gesture-events'

/** Records what `type` events reach a fresh element, as `pick` reads them. */
const createRecorder = <E extends Event>(
  type: string,
  pick: (event: E) => unknown
) => {
  const target = document.body.appendChild(document.createElement('div'))
  const seen: unknown[] = []
  target.addEventListener(type, (event) => seen.push(pick(event as E)))
  return { target, seen }
}

describe('touchAndMove', () => {
  it('puts one finger down at `from`, then moves it to `to`', () => {
    const target = document.body.appendChild(document.createElement('div'))
    const seen: string[] = []
    for (const type of ['touchstart', 'touchmove']) {
      target.addEventListener(type, (event) => {
        const [touch] = (event as TouchEvent).touches
        seen.push(`${type} ${touch?.clientX},${touch?.clientY}`)
      })
    }

    touchAndMove(
      target,
      { clientX: 10, clientY: 20 },
      { clientX: 15, clientY: 5 }
    )

    expect(seen).toEqual(['touchstart 10,20', 'touchmove 15,5'])
  })
})

describe('turnWheel', () => {
  it("keeps the `clientX` and `ctrlKey` a test DOM's WheelEvent drops", () => {
    const { target, seen } = createRecorder<WheelEvent>('wheel', (event) => ({
      clientX: event.clientX,
      deltaY: event.deltaY,
      ctrlKey: event.ctrlKey,
    }))

    turnWheel(target, 120, -10, { ctrlKey: true })

    expect(seen).toEqual([{ clientX: 120, deltaY: -10, ctrlKey: true }])
  })

  it('returns whether the page would scroll', () => {
    const { target } = createRecorder('wheel', (event) =>
      event.preventDefault()
    )

    expect(turnWheel(target, 0, 10)).toBe(false)
  })
})

describe('pinchTrackpad', () => {
  it('turns a ctrl-held wheel at each point in turn', () => {
    const { target, seen } = createRecorder<WheelEvent>('wheel', (event) => [
      event.clientX,
      event.ctrlKey,
    ])

    pinchTrackpad(target, [10, 20])

    expect(seen).toEqual([
      [10, true],
      [20, true],
    ])
  })
})

describe('dragPointer', () => {
  it('presses a pointer down at `fromX`, moves it to `toX`, and lifts it there', () => {
    const target = document.body.appendChild(document.createElement('div'))
    const seen: string[] = []
    for (const type of ['pointerdown', 'pointermove', 'pointerup']) {
      target.addEventListener(type, (event) => {
        const { pointerType, clientX } = event as PointerEvent
        seen.push(`${type} ${pointerType} ${clientX}`)
      })
    }

    dragPointer(target, 'touch', 10, 40)

    expect(seen).toEqual([
      'pointerdown touch 10',
      'pointermove touch 40',
      'pointerup touch 40',
    ])
  })
})
