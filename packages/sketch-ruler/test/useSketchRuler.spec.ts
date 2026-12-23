import { useSketchRuler } from '../src/composables/useSketchRuler'

describe('useSketchRuler', () => {
  it('exposes engine, signals and computed lines', () => {
    const ruler = useSketchRuler({
      width: 800,
      height: 600,
      canvasWidth: 700,
      canvasHeight: 500,
      autoCenter: false,
      lines: { h: [10], v: [20] }
    })

    expect(ruler.engine).toBeTruthy()
    expect(ruler.scale()).toBe(1)
    expect(ruler.rectWidth).toBe(800)
    expect(ruler.rectHeight).toBe(600)
    expect(ruler.horizontalLines().map((l) => l.position)).toEqual([10])
    expect(ruler.verticalLines().map((l) => l.position)).toEqual([20])
    expect(ruler.paletteCpu().guideLineColor).toBe('#51d6a9')
    expect(ruler.paletteCpu().hoverColor).toBe('#fff')
    ruler.destroy()
  })

  it('zoomIn / zoomOut / reset / setZoomMode work', () => {
    const ruler = useSketchRuler({ autoCenter: false, scale: 1, zoomStep: 0.25 })
    ruler.zoomIn()
    expect(ruler.scale()).toBe(1.25)
    ruler.zoomOut()
    expect(ruler.scale()).toBe(1)
    ruler.setTransform({ scale: 2, x: 10, y: 20 })
    expect(ruler.scale()).toBe(2)
    expect(ruler.offset()).toEqual({ x: 10, y: 20 })
    ruler.reset()
    expect(ruler.scale()).toBe(1)
    ruler.setZoomMode('content-center')
    expect(ruler.zoomMode()).toBe('content-center')
    ruler.destroy()
  })

  it('supports line CRUD', () => {
    const ruler = useSketchRuler({ autoCenter: false })
    const line = ruler.addLine({ orientation: 'h', position: 123, visible: true, locked: false })
    expect(ruler.horizontalLines()).toHaveLength(1)
    ruler.updateLine(line.id, 200)
    expect(ruler.horizontalLines()[0].position).toBe(200)
    ruler.removeLine(line.id)
    expect(ruler.horizontalLines()).toHaveLength(0)
    ruler.destroy()
  })

  it('merges custom palette and autoCenter', () => {
    const ruler = useSketchRuler({
      width: 1000,
      height: 800,
      canvasWidth: 1000,
      canvasHeight: 500,
      autoCenter: true,
      palette: { guideLineColor: '#ff0000', hoverColor: '#123' }
    })
    expect(ruler.paletteCpu().guideLineColor).toBe('#ff0000')
    expect(ruler.paletteCpu().hoverColor).toBe('#123')
    expect(ruler.scale()).toBeLessThan(1)
    ruler.destroy()
  })
})
