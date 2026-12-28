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

type OrgType = 'person' | 'department'

interface OrgNode {
  id: string
  x: number
  y: number
  w: number
  h: number
  label: string
  role?: string
  type: OrgType
  color: string
}

interface OrgEdge {
  from: string
  to: string
}

@Component({
  selector: 'demo-org-chart',
  standalone: true,
  template: `
    <div class="org-wrapper">
      <div class="org-description">
        说明：该案例展示了如何在组织架构图中直接使用 @sketch-ruler/core 的 TransformEngine 与
        @sketch-ruler/canvas 的 InputManager，实现画布的缩放（Ctrl + 滚轮）与平移（空格 +
        鼠标拖动），并在 Canvas 2D 上绘制层级组织架构，节点可拖拽、连线采用正交折线。
      </div>
      <div class="org-toolbar">
        @if (selectedNode(); as node) {
          <div class="org-info">
            <span class="org-info-label">选中:</span>
            <span class="org-info-value">{{ node.label }} ({{ node.role || node.type }})</span>
          </div>
        }
        <div class="org-spacer"></div>
        <div class="org-hud-inline">
          <span>缩放: {{ scalePercent() }}%</span>
        </div>
      </div>
      <div [class]="'org-canvas-wrapper ' + cursorClass()" #wrapper>
        <canvas #canvas></canvas>
      </div>
    </div>
  `,
  styleUrl: './org-chart.component.css'
})
export class OrgChartComponent implements AfterViewInit, OnDestroy {
  readonly scale = signal(1)
  readonly cursorClass = signal('')
  readonly selectedId = signal<string | null>(null)
  readonly selectedNode = computed<OrgNode | null>(() => {
    const id = this.selectedId()
    if (!id) return null
    return this.nodes.find((n) => n.id === id) ?? null
  })
  readonly scalePercent = computed(() => (this.scale() * 100).toFixed(0))

  private readonly canvasRef = viewChild<ElementRef<HTMLCanvasElement>>('canvas')
  private readonly wrapperRef = viewChild<ElementRef<HTMLDivElement>>('wrapper')

  private readonly nodes: OrgNode[] = [
    {
      id: 'ceo',
      x: 400,
      y: 40,
      w: 140,
      h: 60,
      label: '王总',
      role: 'CEO',
      type: 'person',
      color: '#1e3a5f'
    },
    {
      id: 'cto',
      x: 160,
      y: 190,
      w: 140,
      h: 55,
      label: '李工',
      role: '技术 VP',
      type: 'person',
      color: '#2e5e8e'
    },
    {
      id: 'cpo',
      x: 400,
      y: 190,
      w: 140,
      h: 55,
      label: '张产品',
      role: '产品 VP',
      type: 'person',
      color: '#2e5e8e'
    },
    {
      id: 'cdo',
      x: 640,
      y: 190,
      w: 140,
      h: 55,
      label: '刘设计',
      role: '设计 VP',
      type: 'person',
      color: '#2e5e8e'
    },
    {
      id: 'fe',
      x: 60,
      y: 340,
      w: 120,
      h: 50,
      label: '前端组',
      type: 'department',
      color: '#4a90c6'
    },
    {
      id: 'be',
      x: 200,
      y: 340,
      w: 120,
      h: 50,
      label: '后端组',
      type: 'department',
      color: '#4a90c6'
    },
    {
      id: 'qa',
      x: 130,
      y: 440,
      w: 120,
      h: 50,
      label: '测试组',
      type: 'department',
      color: '#4a90c6'
    },
    {
      id: 'pd1',
      x: 340,
      y: 340,
      w: 120,
      h: 50,
      label: '产品一部',
      type: 'department',
      color: '#4a90c6'
    },
    {
      id: 'pd2',
      x: 480,
      y: 340,
      w: 120,
      h: 50,
      label: '产品二部',
      type: 'department',
      color: '#4a90c6'
    },
    {
      id: 'ui',
      x: 600,
      y: 340,
      w: 120,
      h: 50,
      label: 'UI 组',
      type: 'department',
      color: '#4a90c6'
    },
    {
      id: 'ux',
      x: 740,
      y: 340,
      w: 120,
      h: 50,
      label: 'UX 组',
      type: 'department',
      color: '#4a90c6'
    }
  ]

  private readonly edges: OrgEdge[] = [
    { from: 'ceo', to: 'cto' },
    { from: 'ceo', to: 'cpo' },
    { from: 'ceo', to: 'cdo' },
    { from: 'cto', to: 'fe' },
    { from: 'cto', to: 'be' },
    { from: 'cto', to: 'qa' },
    { from: 'cpo', to: 'pd1' },
    { from: 'cpo', to: 'pd2' },
    { from: 'cdo', to: 'ui' },
    { from: 'cdo', to: 'ux' }
  ]

  private canvas: HTMLCanvasElement | null = null
  private engine: TransformEngine | null = null
  private inputManager: InputManager | null = null
  private unsubscribe: (() => void) | null = null
  private resizeListener: (() => void) | null = null
  private rectWidth = 0
  private rectHeight = 0
  private dragNode: OrgNode | null = null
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

    this.init(canvas)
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

  private init(canvas: HTMLCanvasElement): void {
    this.updateDimensions()
    const { scale, x, y } = this.calculateInitialTransform()
    this.engine?.setTransform({ scale, x, y })

    const engine = this.engine
    if (engine) {
      const inputManager = new InputManager(engine, {
        zoomStep: 0.2,
        zoomMode: 'pointer',
        viewportSize: { width: this.rectWidth, height: this.rectHeight },
        contentSize: { width: 920, height: 560 },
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
    const contentW = 920
    const contentH = 560
    const s = Math.min((this.rectWidth * 0.88) / contentW, (this.rectHeight * 0.88) / contentH)
    return {
      scale: s,
      x: (this.rectWidth - contentW * s) / 2,
      y: (this.rectHeight - contentH * s) / 2 + 10
    }
  }

  private hitTest(worldX: number, worldY: number): OrgNode | null {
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
    this.drawEdges(ctx)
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
      ctx.strokeStyle = '#e0e0e0'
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

    ctx.strokeStyle = '#f0f0f0'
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

    ctx.strokeStyle = '#e0e0e0'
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

  private drawNode(ctx: CanvasRenderingContext2D, node: OrgNode): void {
    const { x, y, w, h, label, role, type, color } = node
    const isSelected = this.selectedId() === node.id
    const r = type === 'person' ? 8 : 4

    ctx.save()

    if (isSelected) {
      ctx.shadowColor = 'rgba(64, 158, 255, 0.45)'
      ctx.shadowBlur = 14
    }

    ctx.fillStyle = color
    ctx.strokeStyle = isSelected ? '#409eff' : '#fff'
    ctx.lineWidth = isSelected ? 2.5 : 1.5
    ctx.beginPath()
    ctx.roundRect(x, y, w, h, r)
    ctx.fill()
    ctx.stroke()

    ctx.shadowColor = 'transparent'
    ctx.shadowBlur = 0

    if (type === 'person') {
      const avatarR = 14
      const avatarX = x + 28
      const avatarY = y + h / 2
      ctx.fillStyle = 'rgba(255,255,255,0.25)'
      ctx.beginPath()
      ctx.arc(avatarX, avatarY, avatarR, 0, Math.PI * 2)
      ctx.fill()
      ctx.strokeStyle = 'rgba(255,255,255,0.5)'
      ctx.lineWidth = 1.5
      ctx.stroke()

      ctx.fillStyle = '#fff'
      ctx.font = `bold ${13}px sans-serif`
      ctx.textAlign = 'left'
      ctx.textBaseline = 'middle'
      ctx.fillText(label, x + 52, y + h / 2 - 7)

      ctx.fillStyle = 'rgba(255,255,255,0.85)'
      ctx.font = `11px sans-serif`
      ctx.fillText(role || '', x + 52, y + h / 2 + 9)
    } else {
      ctx.fillStyle = '#fff'
      ctx.font = `bold ${13}px sans-serif`
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.fillText(label, x + w / 2, y + h / 2)
    }

    ctx.restore()
  }

  private drawArrow(ctx: CanvasRenderingContext2D, x: number, y: number, angle: number): void {
    const arrowSize = 6
    ctx.fillStyle = '#b0b0b0'
    ctx.beginPath()
    ctx.moveTo(x, y)
    ctx.lineTo(
      x - arrowSize * Math.cos(angle - Math.PI / 6),
      y - arrowSize * Math.sin(angle - Math.PI / 6)
    )
    ctx.lineTo(
      x - arrowSize * Math.cos(angle + Math.PI / 6),
      y - arrowSize * Math.sin(angle + Math.PI / 6)
    )
    ctx.closePath()
    ctx.fill()
  }

  private drawEdges(ctx: CanvasRenderingContext2D): void {
    const parentMap = new Map<string, string[]>()
    this.edges.forEach((e) => {
      if (!parentMap.has(e.from)) parentMap.set(e.from, [])
      parentMap.get(e.from)?.push(e.to)
    })

    ctx.save()
    ctx.strokeStyle = '#b0b0b0'
    ctx.lineWidth = 1.8
    ctx.lineCap = 'round'
    ctx.lineJoin = 'round'

    parentMap.forEach((childrenIds, parentId) => {
      const parent = this.nodes.find((n) => n.id === parentId)
      if (!parent) return
      const children = childrenIds
        .map((id) => this.nodes.find((n) => n.id === id))
        .filter((n): n is OrgNode => Boolean(n))
      if (children.length === 0) return

      const px = parent.x + parent.w / 2
      const py = parent.y + parent.h

      if (children.length === 1) {
        const child = children[0]
        const cx = child.x + child.w / 2
        const cy = child.y
        const midY = (py + cy) / 2
        ctx.beginPath()
        ctx.moveTo(px, py)
        ctx.lineTo(px, midY)
        ctx.lineTo(cx, midY)
        ctx.lineTo(cx, cy)
        ctx.stroke()
        this.drawArrow(ctx, cx, cy, Math.PI / 2)
        return
      }

      const cxs = children.map((c) => c.x + c.w / 2)
      const minCx = Math.min(...cxs)
      const maxCx = Math.max(...cxs)
      const minCy = Math.min(...children.map((c) => c.y))
      const midY = (py + minCy) / 2

      ctx.beginPath()
      ctx.moveTo(px, py)
      ctx.lineTo(px, midY)
      ctx.lineTo(minCx, midY)
      ctx.stroke()

      ctx.beginPath()
      ctx.moveTo(minCx, midY)
      ctx.lineTo(maxCx, midY)
      ctx.stroke()

      children.forEach((child) => {
        const cx = child.x + child.w / 2
        const cy = child.y
        ctx.beginPath()
        ctx.moveTo(cx, midY)
        ctx.lineTo(cx, cy)
        ctx.stroke()
        this.drawArrow(ctx, cx, cy, Math.PI / 2)
      })
    })

    ctx.restore()
  }
}
