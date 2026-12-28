import {
  AfterViewInit,
  Component,
  ElementRef,
  OnDestroy,
  computed,
  signal,
  viewChild
} from '@angular/core'
import { InputManager, TransformEngine } from 'angular-sketch-ruler'

interface FlowNode {
  id: string
  x: number
  y: number
  w: number
  h: number
  label: string
  color: string
  type: 'start' | 'process' | 'decision' | 'end'
}

interface FlowEdge {
  from: string
  to: string
  label?: string
}

@Component({
  selector: 'demo-flow-editor',
  standalone: true,
  template: `
    <div class="flow-wrapper">
      <div class="flow-description">
        说明：该案例展示了如何在流程编辑器中直接使用 @sketch-ruler/core 的 TransformEngine 与
        @sketch-ruler/canvas 的 InputManager，实现画布的缩放（Ctrl + 滚轮）与平移（空格 +
        鼠标拖动），并在 Canvas 2D 上绘制可拖拽的流程节点与连线。
      </div>
      <div [class]="'flow-canvas-wrapper ' + cursorClass()" #wrapper>
        <canvas #canvas></canvas>
        <div class="flow-hud">
          <span>缩放: {{ scalePercent() }}%</span>
          @if (selectedNode(); as node) {
            <span>选中: {{ node.label }}</span>
          }
        </div>
      </div>
    </div>
  `,
  styleUrl: './flow-editor.component.css'
})
export class FlowEditorComponent implements AfterViewInit, OnDestroy {
  readonly scale = signal(1)
  readonly cursorClass = signal('')
  readonly selectedId = signal<string | null>(null)
  readonly selectedNode = computed<FlowNode | null>(() => {
    const id = this.selectedId()
    if (!id) return null
    return this.nodes.find((n) => n.id === id) ?? null
  })
  readonly scalePercent = computed(() => (this.scale() * 100).toFixed(0))

  private readonly canvasRef = viewChild<ElementRef<HTMLCanvasElement>>('canvas')
  private readonly wrapperRef = viewChild<ElementRef<HTMLDivElement>>('wrapper')

  private readonly nodes: FlowNode[] = [
    { id: 'start', x: 100, y: 240, w: 100, h: 50, label: '开始', color: '#67c23a', type: 'start' },
    {
      id: 'process1',
      x: 300,
      y: 240,
      w: 130,
      h: 50,
      label: '数据校验',
      color: '#409eff',
      type: 'process'
    },
    {
      id: 'decision',
      x: 550,
      y: 230,
      w: 130,
      h: 70,
      label: '是否通过?',
      color: '#e6a23c',
      type: 'decision'
    },
    {
      id: 'process2',
      x: 550,
      y: 420,
      w: 130,
      h: 50,
      label: '人工审核',
      color: '#409eff',
      type: 'process'
    },
    { id: 'end', x: 820, y: 240, w: 100, h: 50, label: '结束', color: '#f56c6c', type: 'end' }
  ]

  private readonly edges: FlowEdge[] = [
    { from: 'start', to: 'process1' },
    { from: 'process1', to: 'decision' },
    { from: 'decision', to: 'end', label: '是' },
    { from: 'decision', to: 'process2', label: '否' },
    { from: 'process2', to: 'end' }
  ]

  private canvas: HTMLCanvasElement | null = null
  private engine: TransformEngine | null = null
  private inputManager: InputManager | null = null
  private unsubscribe: (() => void) | null = null
  private resizeListener: (() => void) | null = null
  private rectWidth = 0
  private rectHeight = 0
  private dragNode: FlowNode | null = null
  private dragOffset = { x: 0, y: 0 }
  private isSpacePressed = false
  private cleanupListeners: Array<() => void> = []

  private readonly handleKeyDown = (e: KeyboardEvent): void => {
    if (e.key === ' ') this.isSpacePressed = true
  }

  private readonly handleKeyUp = (e: KeyboardEvent): void => {
    if (e.key === ' ') this.isSpacePressed = false
  }

  ngAfterViewInit(): void {
    const canvas = this.canvasRef()?.nativeElement
    const wrapper = this.wrapperRef()?.nativeElement
    if (!canvas || !wrapper) return

    this.canvas = canvas

    const engine = new TransformEngine(
      { x: 0, y: 0, scale: 1 },
      { minZoom: 0.1, maxZoom: 5, enableAnimation: false }
    )
    this.engine = engine

    this.unsubscribe = engine.onUpdate(() => this.draw())

    this.init(canvas, wrapper)
    this.resizeListener = () => {
      this.updateDimensions()
      this.draw()
    }
    window.addEventListener('resize', this.resizeListener)
  }

  ngOnDestroy(): void {
    if (this.resizeListener) {
      window.removeEventListener('resize', this.resizeListener)
    }
    this.unsubscribe?.()
    this.inputManager?.destroy()
    this.cleanupListeners.forEach((off) => off())
    this.cleanupListeners = []
    this.engine?.destroy()
  }

  private init(canvas: HTMLCanvasElement, wrapper: HTMLDivElement): void {
    this.updateDimensions()
    const { scale, x, y } = this.calculateInitialTransform()
    this.engine?.setTransform({ scale, x, y })

    const engine = this.engine
    if (engine) {
      const inputManager = new InputManager(engine, {
        zoomStep: 0.25,
        zoomMode: 'pointer',
        viewportSize: { width: this.rectWidth, height: this.rectHeight },
        contentSize: { width: 960, height: 520 },
        onCursorChange: (cls) => this.cursorClass.set(cls)
      })
      inputManager.bind(canvas)
      this.inputManager = inputManager
    }

    const onMouseDown = (e: MouseEvent): void => this.handleMouseDown(e)
    const onMouseMove = (e: MouseEvent): void => this.handleMouseMove(e)
    const onMouseUp = (): void => this.handleMouseUp()

    canvas.addEventListener('mousedown', onMouseDown)
    canvas.addEventListener('mousemove', onMouseMove)
    canvas.addEventListener('mouseup', onMouseUp)
    canvas.addEventListener('mouseleave', onMouseUp)
    document.addEventListener('mouseup', onMouseUp)
    document.addEventListener('keydown', this.handleKeyDown)
    document.addEventListener('keyup', this.handleKeyUp)
    this.cleanupListeners.push(
      () => canvas.removeEventListener('mousedown', onMouseDown),
      () => canvas.removeEventListener('mousemove', onMouseMove),
      () => canvas.removeEventListener('mouseup', onMouseUp),
      () => canvas.removeEventListener('mouseleave', onMouseUp),
      () => document.removeEventListener('mouseup', onMouseUp),
      () => document.removeEventListener('keydown', this.handleKeyDown),
      () => document.removeEventListener('keyup', this.handleKeyUp)
    )
  }

  private updateDimensions(): void {
    const wrapper = this.wrapperRef()?.nativeElement
    if (!wrapper || !this.canvas) return
    this.rectWidth = wrapper.clientWidth
    this.rectHeight = wrapper.clientHeight
    this.canvas.width = this.rectWidth
    this.canvas.height = this.rectHeight
  }

  private calculateInitialTransform(): { scale: number; x: number; y: number } {
    const contentW = 960
    const contentH = 520
    const s = Math.min((this.rectWidth * 0.85) / contentW, (this.rectHeight * 0.85) / contentH)
    return {
      scale: s,
      x: (this.rectWidth - contentW * s) / 2,
      y: (this.rectHeight - contentH * s) / 2
    }
  }

  private hitTest(worldX: number, worldY: number): FlowNode | null {
    for (let i = this.nodes.length - 1; i >= 0; i--) {
      const n = this.nodes[i]
      if (worldX >= n.x && worldX <= n.x + n.w && worldY >= n.y && worldY <= n.y + n.h) {
        return n
      }
    }
    return null
  }

  private handleMouseDown(e: MouseEvent): void {
    if (e.button !== 0) return
    if (this.isSpacePressed) return
    e.stopPropagation()
    if (!this.engine) return

    const world = this.engine.toWorldPoint(e.offsetX, e.offsetY)
    const node = this.hitTest(world.x, world.y)

    if (node) {
      this.dragNode = node
      this.dragOffset = { x: world.x - node.x, y: world.y - node.y }
      this.selectedId.set(node.id)
      this.draw()
    } else {
      this.selectedId.set(null)
      this.draw()
    }
  }

  private handleMouseMove(e: MouseEvent): void {
    if (!this.dragNode || !this.engine) return
    const world = this.engine.toWorldPoint(e.offsetX, e.offsetY)
    this.dragNode.x = world.x - this.dragOffset.x
    this.dragNode.y = world.y - this.dragOffset.y
    this.draw()
  }

  private handleMouseUp(): void {
    this.dragNode = null
  }

  private draw(): void {
    const canvas = this.canvas
    if (!canvas || !this.engine) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    const state = this.engine.getState()
    this.scale.set(state.scale)

    ctx.clearRect(0, 0, this.rectWidth, this.rectHeight)

    ctx.save()
    ctx.setTransform(state.scale, 0, 0, state.scale, state.x, state.y)

    this.drawGrid(ctx)
    this.edges.forEach((edge) => this.drawEdge(ctx, edge))
    this.nodes.forEach((node) => this.drawNode(ctx, node))

    ctx.restore()
  }

  private drawGrid(ctx: CanvasRenderingContext2D): void {
    if (!this.engine) return
    const step = 50
    const minorStep = 10

    const topLeft = this.engine.toWorldPoint(0, 0)
    const bottomRight = this.engine.toWorldPoint(this.rectWidth, this.rectHeight)

    const startX = Math.floor(topLeft.x / minorStep) * minorStep
    const startY = Math.floor(topLeft.y / minorStep) * minorStep
    const endX = Math.ceil(bottomRight.x / minorStep) * minorStep
    const endY = Math.ceil(bottomRight.y / minorStep) * minorStep

    const maxLines = 300
    const hCount = Math.ceil((endX - startX) / minorStep)
    const vCount = Math.ceil((endY - startY) / minorStep)

    if (hCount > maxLines || vCount > maxLines) {
      const mainStartX = Math.floor(topLeft.x / step) * step
      const mainStartY = Math.floor(topLeft.y / step) * step
      const mainEndX = Math.ceil(bottomRight.x / step) * step
      const mainEndY = Math.ceil(bottomRight.y / step) * step

      ctx.strokeStyle = '#d0d0d0'
      ctx.lineWidth = 1

      for (let x = mainStartX; x <= mainEndX; x += step) {
        ctx.beginPath()
        ctx.moveTo(x, mainStartY)
        ctx.lineTo(x, mainEndY)
        ctx.stroke()
      }

      for (let y = mainStartY; y <= mainEndY; y += step) {
        ctx.beginPath()
        ctx.moveTo(mainStartX, y)
        ctx.lineTo(mainEndX, y)
        ctx.stroke()
      }
      return
    }

    ctx.strokeStyle = '#eaeaea'
    ctx.lineWidth = 1
    for (let x = startX; x <= endX; x += minorStep) {
      ctx.beginPath()
      ctx.moveTo(x, startY)
      ctx.lineTo(x, endY)
      ctx.stroke()
    }
    for (let y = startY; y <= endY; y += minorStep) {
      ctx.beginPath()
      ctx.moveTo(startX, y)
      ctx.lineTo(endX, y)
      ctx.stroke()
    }

    ctx.strokeStyle = '#d0d0d0'
    ctx.lineWidth = 1.5
    for (let x = startX; x <= endX; x += step) {
      ctx.beginPath()
      ctx.moveTo(x, startY)
      ctx.lineTo(x, endY)
      ctx.stroke()
    }
    for (let y = startY; y <= endY; y += step) {
      ctx.beginPath()
      ctx.moveTo(startX, y)
      ctx.lineTo(endX, y)
      ctx.stroke()
    }
  }

  private drawNode(ctx: CanvasRenderingContext2D, node: FlowNode): void {
    const r = 6
    const isSelected = this.selectedId() === node.id

    ctx.save()

    if (isSelected) {
      ctx.shadowColor = 'rgba(64, 158, 255, 0.5)'
      ctx.shadowBlur = 12
    }

    ctx.fillStyle = node.color
    ctx.beginPath()
    ctx.roundRect(node.x, node.y, node.w, node.h, r)
    ctx.fill()

    ctx.shadowColor = 'transparent'
    ctx.shadowBlur = 0

    ctx.strokeStyle = isSelected ? '#409eff' : '#fff'
    ctx.lineWidth = isSelected ? 2.5 : 1.5
    ctx.stroke()

    ctx.fillStyle = '#fff'
    ctx.font = `bold ${14}px sans-serif`
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText(node.label, node.x + node.w / 2, node.y + node.h / 2)

    ctx.restore()
  }

  private drawEdge(ctx: CanvasRenderingContext2D, edge: FlowEdge): void {
    const from = this.nodes.find((n) => n.id === edge.from)
    const to = this.nodes.find((n) => n.id === edge.to)
    if (!from || !to) return

    const x1 = from.x + from.w
    const y1 = from.y + from.h / 2
    const x2 = to.x
    const y2 = to.y + to.h / 2

    const cp1x = x1 + (x2 - x1) * 0.5
    const cp1y = y1
    const cp2x = x2 - (x2 - x1) * 0.5
    const cp2y = y2

    ctx.save()
    ctx.strokeStyle = '#909399'
    ctx.lineWidth = 2
    ctx.beginPath()
    ctx.moveTo(x1, y1)
    ctx.bezierCurveTo(cp1x, cp1y, cp2x, cp2y, x2, y2)
    ctx.stroke()

    const arrowSize = 8
    const angle = Math.atan2(y2 - cp2y, x2 - cp2x)
    ctx.fillStyle = '#909399'
    ctx.beginPath()
    ctx.moveTo(x2, y2)
    ctx.lineTo(
      x2 - arrowSize * Math.cos(angle - Math.PI / 6),
      y2 - arrowSize * Math.sin(angle - Math.PI / 6)
    )
    ctx.lineTo(
      x2 - arrowSize * Math.cos(angle + Math.PI / 6),
      y2 - arrowSize * Math.sin(angle + Math.PI / 6)
    )
    ctx.closePath()
    ctx.fill()

    if (edge.label) {
      const mx = (x1 + x2) / 2
      const my = (y1 + y2) / 2 - 8
      ctx.fillStyle = '#606266'
      ctx.font = '12px sans-serif'
      ctx.textAlign = 'center'
      ctx.textBaseline = 'bottom'
      ctx.fillText(edge.label, mx, my)
    }

    ctx.restore()
  }
}
