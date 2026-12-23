import { signal } from '@angular/core'
import { useSnapDetection, useRulerSnap } from '../src/composables/useSnapDetection'
import type { GuideLine } from '@sketch-ruler/core'

describe('useSnapDetection', () => {
  const guideLines: GuideLine[] = [
    { id: 'h1', orientation: 'h', position: 100, visible: true },
    { id: 'v1', orientation: 'v', position: 200, visible: true },
    { id: 'h2', orientation: 'h', position: 400, visible: false }
  ]

  it('snaps near visible guide line', () => {
    const { detect } = useSnapDetection(1, { x: 0, y: 0 }, guideLines, {
      threshold: 5,
      strength: 0.5
    })
    const result = detect(102, 'h')
    expect(result).not.toBeNull()
    expect(result?.target.type).toBe('guide-line')
    expect(result?.target.position).toBe(100)
    expect(result?.position).toBeCloseTo(101)
  })

  it('returns null outside threshold', () => {
    const { detect } = useSnapDetection(1, { x: 0, y: 0 }, guideLines, { threshold: 5 })
    expect(detect(120, 'h')).toBeNull()
  })

  it('ignores hidden guide lines', () => {
    const { detect } = useSnapDetection(1, { x: 0, y: 0 }, guideLines, { threshold: 5 })
    expect(detect(400, 'h')).toBeNull()
  })

  it('uses offset by direction and scale', () => {
    const { detect } = useSnapDetection(2, { x: 10, y: 20 }, guideLines, { threshold: 5 })
    // screenPos 220 -> world (220 - 20) / 2 = 100 -> 命中 h=100
    const result = detect(220, 'h')
    expect(result?.target.position).toBe(100)

    // 垂直方向使用 offset.x：screenPos (200 * 2 + 10) = 410 -> world 200
    const vResult = detect(410, 'v')
    expect(vResult?.target.position).toBe(200)
  })

  it('recomputes engine reactively when guide lines signal changes', () => {
    const lines = signal<GuideLine[]>([{ id: 'h1', orientation: 'h', position: 100 }])
    const { detect, engine } = useSnapDetection(1, { x: 0, y: 0 }, lines, { threshold: 5 })
    expect(detect(150, 'h')).toBeNull()
    expect(engine()).toBeTruthy()

    lines.set([{ id: 'h3', orientation: 'h', position: 150 }])
    const result = detect(152, 'h')
    expect(result?.target.position).toBe(150)
  })

  it('supports custom strength', () => {
    const { detect } = useSnapDetection(1, { x: 0, y: 0 }, guideLines, {
      threshold: 5,
      strength: 1
    })
    expect(detect(103, 'h')?.position).toBe(100)
  })
})

describe('useRulerSnap', () => {
  it('snaps to tick targets', () => {
    const { snap } = useRulerSnap({
      threshold: 5,
      scale: 1,
      tickTargets: [0, 10, 20],
      strength: 1
    })
    const result = snap(10.4, 'h')
    expect(result?.target.type).toBe('tick')
    expect(result?.position).toBe(10)
    expect(snap(50, 'h')).toBeNull()
  })

  it('supports guide line / custom / grid targets', () => {
    const { snap } = useRulerSnap({
      threshold: 8,
      scale: 1,
      guideLineTargets: [100],
      customTargets: [300],
      gridSize: 25,
      strength: 1
    })
    expect(snap(101, 'h')?.target.type).toBe('guide-line')
    expect(snap(302, 'v')?.target.type).toBe('custom')
    expect(snap(51, 'h')?.target.type).toBe('grid')
  })

  it('return null when scale is invalid', () => {
    const { snap } = useRulerSnap({ threshold: 5, scale: 0, guideLineTargets: [10] })
    expect(snap(10, 'h')).toBeNull()
  })
})
