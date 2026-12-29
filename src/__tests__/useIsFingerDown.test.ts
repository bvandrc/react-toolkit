import { fireEvent, renderHook } from '@testing-library/react'

import { useIsFingerDown } from '../useIsFingerDown'

describe('useIsFingerDown', () => {
  it('tells whether a finger is down, as touches start and end', () => {
    const { result } = renderHook(() => useIsFingerDown())
    const isFingerDown = result.current
    expect(isFingerDown(), 'before any touch').toBe(false)

    fireEvent.touchStart(document.body, { touches: [{}] })
    expect(isFingerDown(), 'touching').toBe(true)

    fireEvent.touchEnd(document.body, { touches: [] })
    expect(isFingerDown(), 'lifted').toBe(false)
  })
})
