import { signal } from '@angular/core'
import { useRulerScale, getTickConfig, applyHysteresis } from '../src/composables/useRulerScale'
import { computeScaleMarks } from '@sketch-ruler/core'

describe('useRulerScale', () => {
  it('computes marks reactively from signals', () => {
    const scale = signal(1)
    const offset = signal(0)
    const viewport = signal(800)
    const thick = signal(20)

    const { marks, currentConfig } = useRulerScale(scale, offset, viewport, thick)

    expect(marks()).toEqual(
      computeScaleMarks({ scale: 1, offset: 0, viewportSize: 800, thick: 20 })
    )
    expect(currentConfig()).toEqual(getTickConfig(1))
    expect(marks().length).toBeGreaterThan(0)
  })

  it('recomputes when inputs change', () => {
    const scale = signal(1)
    const offset = signal(0)
    const viewport = signal(800)
    const thick = signal(20)

    const { marks, currentConfig } = useRulerScale(scale, offset, viewport, thick)
    const before = marks()

    offset.set(200)
    const afterOffset = marks()
    expect(afterOffset).not.toEqual(before)

    scale.set(0.25)
    expect(currentConfig()).toEqual(getTickConfig(0.25))
    expect(marks()).not.toEqual(afterOffset)
  })

  it('supports plain values and optional canvasSize / showMinorTicks', () => {
    const { marks } = useRulerScale(1, 0, 600, 16, 500, true)
    const expected = computeScaleMarks({
      scale: 1,
      offset: 0,
      viewportSize: 600,
      thick: 16,
      canvasSize: 500,
      showMinorTicks: true
    })
    expect(marks()).toEqual(expected)
  })

  it('re-exports core helpers', () => {
    expect(getTickConfig(1)).toBeTruthy()
    expect(typeof applyHysteresis).toBe('function')
  })
})
