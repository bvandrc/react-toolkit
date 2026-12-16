import { useRef } from 'react'
import { render, renderHook, screen } from '@testing-library/react'

import { dragPointer, pinchTrackpad, turnWheel } from '@/test-support/internal'
import { useZoomPanGestures, type ZoomPanGestures } from '../useZoomPanGestures'

const T_IDS = { TARGET: 'target' } as const

/** One pixel across the target covers ten of the value, from 0 at its left. */
const VALUE_PER_PX = 10

/** A target the hook zooms and pans, whose value at a point is ten per pixel across. */
const ZoomPanTarget = (gestures: Pick<ZoomPanGestures, 'onZoom' | 'onPan'>) => {
  const targetRef = useRef<HTMLDivElement>(null)
  useZoomPanGestures(targetRef, {
    getValueAt: (clientX) => clientX * VALUE_PER_PX,
    valuePerPx: VALUE_PER_PX,
    ...gestures,
  })
  return <div ref={targetRef} data-testid={T_IDS.TARGET} />
}

/** Renders the target with `gestures`' handlers, returning it. */
const renderTarget = (gestures: Pick<ZoomPanGestures, 'onZoom' | 'onPan'>) => {
  render(<ZoomPanTarget {...gestures} />)
  return screen.getByTestId(T_IDS.TARGET)
}

describe('useZoomPanGestures', () => {
  it('zooms around the value under the wheel, in place of scrolling the page', () => {
    const onZoom = vi.fn()
    const target = renderTarget({ onZoom })

    const scrolled = turnWheel(target, 15, -100)
    expect(scrolled).toBe(false)
    // At 15px across, so the value there.
    expect(onZoom).toHaveBeenCalledWith(150, expect.any(Number))
    turnWheel(target, 15, 100)
    const [[, upFactor], [, downFactor]] = onZoom.mock.calls
    // Turned up, it narrows the span; turned down, it widens it again.
    expect(upFactor).toBeLessThan(1)
    expect(downFactor).toBeCloseTo(1 / upFactor)
  })

  it('leaves the wheel to scroll the page without an `onZoom`', () => {
    const onPan = vi.fn()
    const target = renderTarget({ onPan })

    expect(turnWheel(target, 15, -100)).toBe(true)
    expect(turnWheel(target, 15, 0, { deltaX: 40 })).toBe(true)
    expect(onPan).not.toHaveBeenCalled()
  })

  it('pans for a sideways scroll, by its distance in the value, rather than zooming', () => {
    const onZoom = vi.fn()
    const onPan = vi.fn()
    const target = renderTarget({ onZoom, onPan })

    turnWheel(target, 15, 0, { deltaX: 40 })
    expect(onZoom).not.toHaveBeenCalled()
    expect(onPan).toHaveBeenCalledWith(40 * VALUE_PER_PX)
  })

  it("zooms for a trackpad's pinch, around the point under it, rather than as a wheel's turn", () => {
    const onZoom = vi.fn()
    const target = renderTarget({ onZoom })

    // Two steps, since the first only sets where the pinch starts.
    pinchTrackpad(target, [15, 15])
    // A plain wheel turned at the same point, for the zoom it would take.
    turnWheel(target, 15, -100)
    const [pinchCall, wheelCall] = onZoom.mock.calls
    expect(onZoom).toHaveBeenCalledTimes(2)
    // Spreading, so zooming in, by its own scale rather than a wheel's.
    expect(pinchCall[1]).toBeLessThan(1)
    expect(pinchCall[1]).not.toBe(wheelCall[1])
    expect(pinchCall[0]).toBe(wheelCall[0])
  })

  it('leaves a pinch to zoom the page without an `onZoom`', () => {
    const onPan = vi.fn()
    const target = renderTarget({ onPan })

    const zoomedPage = pinchTrackpad(target, [15, 10])
    expect(zoomedPage).toEqual([true, true])
    expect(onPan).not.toHaveBeenCalled()
  })

  it('reports a pinch underway until it ends, and pans for its fingers moved together', () => {
    vi.useFakeTimers()
    const onPan = vi.fn()
    const target = document.createElement('div')
    document.body.append(target)
    const { result: pinchingRef } = renderHook(() =>
      useZoomPanGestures(
        { current: target },
        {
          getValueAt: (clientX) => clientX,
          valuePerPx: VALUE_PER_PX,
          onZoom: vi.fn(),
          onPan,
        }
      )
    )

    pinchTrackpad(target, [15, 10])
    expect(pinchingRef.current.current, 'mid-pinch').toBe(true)
    // Moved 5px left, so the span moves right by 5px's worth.
    expect(onPan).toHaveBeenCalledWith(5 * VALUE_PER_PX)
    // A trackpad's pinch ends once its wheel events stop.
    vi.advanceTimersByTime(1000)
    expect(pinchingRef.current.current, 'ended').toBe(false)
  })

  it("pans for a mouse's drag, the other way to it, and leaves a finger's alone", () => {
    const onPan = vi.fn()
    const target = renderTarget({ onZoom: vi.fn(), onPan })

    dragPointer(target, 'touch', 30, 10)
    expect(onPan).not.toHaveBeenCalled()
    // Dragged left, the span moves right, toward later values.
    dragPointer(target, 'mouse', 30, 10)
    expect(onPan).toHaveBeenCalledWith(20 * VALUE_PER_PX)
  })
})
