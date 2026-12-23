import { useCanvasTransform } from '../src/composables/useCanvasTransform'

describe('useCanvasTransform', () => {
  it('creates an engine with initial state and reactive signals', () => {
    const tf = useCanvasTransform({
      initialScale: 1.5,
      initialOffset: { x: 20, y: 30 },
      minZoom: 0.5,
      maxZoom: 4
    })

    expect(tf.engine).toBeTruthy()
    expect(tf.scale()).toBe(1.5)
    expect(tf.offset()).toEqual({ x: 20, y: 30 })
    expect(tf.engine.getState()).toEqual({ scale: 1.5, x: 20, y: 30 })
    tf.destroy()
  })

  it('autoCenter computes fit transform from canvas and viewport size', () => {
    const tf = useCanvasTransform({
      autoCenter: true,
      canvasSize: { width: 1000, height: 500 },
      viewportSize: { width: 1000, height: 800 },
      paddingRatio: 0.2
    })

    const state = tf.engine.getState()
    expect(state.scale).toBeLessThan(1)
    expect(tf.scale()).toBeCloseTo(state.scale)
    expect(tf.offset().x).toBeCloseTo(state.x)
    expect(tf.offset().y).toBeCloseTo(state.y)
    tf.destroy()
  })

  it('ignores invalid sizes in autoCenter and falls back to initial values', () => {
    const tf = useCanvasTransform({
      initialScale: 2,
      initialOffset: { x: 5, y: 6 },
      autoCenter: true,
      canvasSize: { width: 0, height: 500 },
      viewportSize: { width: 1000, height: 800 }
    })
    expect(tf.scale()).toBe(2)
    expect(tf.offset()).toEqual({ x: 5, y: 6 })
    tf.destroy()
  })

  it('setTransform / zoomBy / zoomTo / panBy update signals', () => {
    const tf = useCanvasTransform({ initialScale: 1, initialOffset: { x: 0, y: 0 } })

    tf.setTransform({ scale: 2, x: 10, y: 20 })
    expect(tf.scale()).toBe(2)
    expect(tf.offset()).toEqual({ x: 10, y: 20 })

    tf.panBy(5, -5)
    expect(tf.offset()).toEqual({ x: 15, y: 15 })

    tf.zoomTo(3, 0, 0)
    expect(tf.scale()).toBe(3)

    tf.zoomBy(1, 0, 0)
    expect(tf.scale()).toBe(4)
    tf.destroy()
  })

  it('clamps scale to minZoom / maxZoom', () => {
    const tf = useCanvasTransform({ minZoom: 0.5, maxZoom: 2 })
    tf.zoomTo(10, 0, 0)
    expect(tf.scale()).toBe(2)
    tf.zoomTo(0.01, 0, 0)
    expect(tf.scale()).toBe(0.5)
    tf.destroy()
  })

  it('reset restores initial transform', () => {
    const tf = useCanvasTransform({ initialScale: 1.25, initialOffset: { x: 12, y: 34 } })
    tf.setTransform({ scale: 3, x: 100, y: 200 })
    tf.reset()
    expect(tf.scale()).toBe(1.25)
    expect(tf.offset()).toEqual({ x: 12, y: 34 })
    tf.destroy()
  })

  it('converts between world and screen points', () => {
    const tf = useCanvasTransform({ initialScale: 2, initialOffset: { x: 10, y: 20 } })
    expect(tf.toWorldPoint(30, 60)).toEqual({ x: 10, y: 20 })
    expect(tf.toScreenPoint(10, 20)).toEqual({ x: 30, y: 60 })
    tf.destroy()
  })

  it('destroy stops engine updates', () => {
    const tf = useCanvasTransform({ initialScale: 1 })
    tf.destroy()
    tf.engine.setTransform({ scale: 2 })
    expect(tf.scale()).toBe(1)
  })
})
