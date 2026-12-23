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

interface Point {
  x: number
  y: number
}

type ElementType = 'rect' | 'ellipse' | 'line' | 'freedraw' | 'text'

interface BaseElement {
  id: string
  type: ElementType
  x: number
  y: number
  w: number
  h: number
  color: string
  strokeWidth: number
  selected: boolean
}

interface FreedrawElement extends BaseElement {
  type: 'freedraw'
  points: Point[]
}

interface TextElement extends BaseElement {
  type: 'text'
  text: string
}

interface LineElement extends BaseElement {
  type: 'line'
}

interface RectElement extends BaseElement {
  type: 'rect'
}

interface EllipseElement extends BaseElement {
  type: 'ellipse'
}

type WbElement = RectElement | EllipseElement | LineElement | FreedrawElement | TextElement

type Tool = 'select' | 'freedraw' | 'rect' | 'ellipse' | 'line' | 'text'

const tools: Array<{ id: Tool; label: string }> = [
  { id: 'select', label: '选择' },
  { id: 'freedraw', label: '手绘' },
  { id: 'rect', label: '矩形' },
  { id: 'ellipse', label: '圆形' },
  { id: 'line', label: '直线' },
  { id: 'text', label: '文本' }
]

const colors = ['#333333', '#e03131', '#2f9e44', '#1971c2', '#f08c00', '#9c36b5']

const defaultElements = (): WbElement[] => [
  {
    id: 'el-1',
    type: 'text',
    x: -280,
    y: -200,
    w: 0,
    h: 0,
    text: 'angular-sketch-ruler 无限白板',
    color: '#333333',
    strokeWidth: 0,
    selected: false
  },
  {
    id: 'el-2',
    type: 'rect',
    x: -260,
    y: -120,
    w: 180,
    h: 120,
    color: '#1971c2',
    strokeWidth: 2,
    selected: false
  },
  {
    id: 'el-3',
    type: 'ellipse',
    x: 40,
    y: -120,
    w: 160,
    h: 120,
    color: '#2f9e44',
    strokeWidth: 2,
    selected: false
  },
  {
    id: 'el-4',
    type: 'line',
    x: -260,
    y: 80,
    w: 240,
    h: 140,
    color: '#f08c00',
    strokeWidth: 2,
    selected: false
  },
  {
    id: 'el-5',
    type: 'freedraw',
    x: 20,
    y: 60,
    w: 180,
    h: 60,
    points: [
      { x: 20, y: 120 },
      { x: 50, y: 70 },
      { x: 80, y: 120 },
      { x: 110, y: 70 },
      { x: 140, y: 120 },
      { x: 170, y: 70 },
      { x: 200, y: 120 }
    ],
    color: '#9c36b5',
    strokeWidth: 2,
    selected: false
  },
  {
    id: 'el-6',
    type: 'ellipse',
    x: -80,
    y: 200,
    w: 200,
    h: 100,
    color: '#e03131',
    strokeWidth: 2,
    selected: false
  },
  {
    id: 'el-7',
    type: 'text',
    x: -60,
    y: 235,
    w: 0,
    h: 0,
    text: 'Ctrl+滚轮缩放  空格拖拽',
    color: '#333333',
    strokeWidth: 0,
    selected: false
  }
]

interface DragState {
  type: 'move' | 'create'
  el?: WbElement
  offsetX?: number
  offsetY?: number
  startX?: number
  startY?: number
}

@Component({
  selector: 'demo-whiteboard',
  standalone: true,
  template: `
    <div class="wb-whiteboard">
      <div class="wb-toolbar">
        <div class="wb-tool-group">
          @for (t of tools; track t.id) {
            <button
              type="button"
              [class]="'wb-tool-btn' + (tool() === t.id ? ' active' : '')"
              [title]="t.label"
              (click)="tool.set(t.id)"
            >
              <span class="wb-tool-icon">
                <svg
                  viewBox="0 0 24 24"
                  width="16"
                  height="16"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="2"
                  stroke-linecap="round"
                  stroke-linejoin="round"
                >
                  @switch (t.id) {
                    @case ('select') {
                      <path d="M3 3l7.07 16.97 2.51-7.39 7.39-2.51L3 3z" />
                    }
                    @case ('freedraw') {
                      <path d="M12 19l7-7 3 3-7 7-3-3z" />
                      <path d="M18 13l-1.5-7.5L2 2l3.5 14.5L13 18l5-5z" />
                      <path d="M2 2l7.586 7.586" />
                      <circle cx="11" cy="11" r="2" />
                    }
                    @case ('rect') {
                      <rect x="3" y="3" width="18" height="18" rx="2" />
                    }
                    @case ('ellipse') {
                      <circle cx="12" cy="12" r="9" />
                    }
                    @case ('line') {
                      <line x1="5" y1="19" x2="19" y2="5" />
                    }
                    @case ('text') {
                      <path d="M4 7V5h16v2M9 20h6M12 5v15" />
                    }
                  }
                </svg>
              </span>
            </button>
          }
        </div>
        <div class="wb-divider"></div>
        <div class="wb-color-group">
          @for (c of colors; track c) {
            <button
              type="button"
              [class]="'wb-color-btn' + (currentColor() === c ? ' active' : '')"
              [style.background]="c"
              (click)="currentColor.set(c)"
            ></button>
          }
        </div>
        <div class="wb-divider"></div>
        <button type="button" class="wb-tool-btn" title="清空画布" (click)="clearAll()">
          🗑️
        </button>
      </div>

      <div [class]="'wb-canvas-wrapper ' + cursorClass()" #wrapper>
        <canvas #canvas></canvas>
        <div class="wb-hud">
          <span>缩放: {{ scalePercent() }}%</span>
          <span>元素: {{ elementCount() }}</span>
          <span class="wb-hint">Ctrl+滚轮缩放 | 空格拖拽 | Delete 删除</span>
        </div>
      </div>
    </div>
  `,
  styleUrl: './whiteboard.component.css'
})
export class WhiteboardComponent implements AfterViewInit, OnDestroy {
  readonly tools = tools
  readonly colors = colors

  readonly scale = signal(1)
  readonly cursorClass = signal('')
  readonly tool = signal<Tool>('select')
  readonly currentColor = signal('#333333')
  readonly elementCount = signal(7)
  readonly scalePercent = computed(() => (this.scale() * 100).toFixed(0))

  private readonly canvasRef = viewChild<ElementRef<HTMLCanvasElement>>('canvas')
  private readonly wrapperRef = viewChild<ElementRef<HTMLDivElement>>('wrapper')

  private elements: WbElement[] = defaultElements()
  private idCounter = 7

  private canvas: HTMLCanvasElement | null = null
  private engine: TransformEngine | null = null
  private inputManager: InputManager | null = null
  private unsubscribe: (() => void) | null = null
  private resizeListener: (() => void) | null = null
  private rectWidth = 0
  private rectHeight = 0
  private dragState: DragState | null = null
  private isSpacePressed = false
  private cleanupListeners: Array<() => void> = []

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

  clearAll(): void {
    this.elements = []
    this.dragState = null
    this.elementCount.set(0)
    this.draw()
  }

  private readonly handleKeyDown = (e: KeyboardEvent): void => {
    if (e.key === ' ') {
      this.isSpacePressed = true
    }
    if (e.key === 'Delete' || e.key === 'Backspace') {
      const before = this.elements.length
      this.elements = this.elements.filter((el) => !el.selected)
      if (this.elements.length !== before) {
        this.elementCount.set(this.elements.length)
        this.draw()
      }
    }
  }

  private readonly handleKeyUp = (e: KeyboardEvent): void => {
    if (e.key === ' ') {
      this.isSpacePressed = false
    }
  }

  private init(canvas: HTMLCanvasElement): void {
    this.updateDimensions()
    this.engine?.setTransform({ scale: 1, x: this.rectWidth / 2, y: this.rectHeight / 2 })

    const engine = this.engine
    if (engine) {
      const inputManager = new InputManager(engine, {
        zoomStep: 0.25,
        zoomMode: 'pointer',
        viewportSize: { width: this.rectWidth, height: this.rectHeight },
        onCursorChange: (cls) => this.cursorClass.set(cls)
      })
      inputManager.bind(canvas)
      this.inputManager = inputManager
    }

    const onMouseDown = (e: MouseEvent): void => this.handleMouseDown(e)
    const onMouseMove = (e: MouseEvent): void => this.handleMouseMove(e)
    const onMouseUp = (): void => this.handleMouseUp()

    canvas.addEventListener('mousedown', onMouseDown)
    document.addEventListener('mousemove', onMouseMove)
    document.addEventListener('mouseup', onMouseUp)
    document.addEventListener('keydown', this.handleKeyDown)
    document.addEventListener('keyup', this.handleKeyUp)
    this.cleanupListeners.push(
      () => canvas.removeEventListener('mousedown', onMouseDown),
      () => document.removeEventListener('mousemove', onMouseMove),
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

  private generateId(): string {
    return `el-${++this.idCounter}`
  }

  private distToSegment(p: Point, v: Point, w: Point): number {
    const l2 = (w.x - v.x) ** 2 + (w.y - v.y) ** 2
    if (l2 === 0) return Math.hypot(p.x - v.x, p.y - v.y)
    let t = ((p.x - v.x) * (w.x - v.x) + (p.y - v.y) * (w.y - v.y)) / l2
    t = Math.max(0, Math.min(1, t))
    return Math.hypot(p.x - (v.x + t * (w.x - v.x)), p.y - (v.y + t * (w.y - v.y)))
  }

  private hitTest(el: WbElement, wx: number, wy: number): boolean {
    const padding = 6
    switch (el.type) {
      case 'rect':
        return (
          wx >= el.x - padding &&
          wx <= el.x + el.w + padding &&
          wy >= el.y - padding &&
          wy <= el.y + el.h + padding
        )
      case 'ellipse': {
        const cx = el.x + el.w / 2
        const cy = el.y + el.h / 2
        const rx = Math.abs(el.w) / 2 + padding
        const ry = Math.abs(el.h) / 2 + padding
        const dx = wx - cx
        const dy = wy - cy
        return (dx * dx) / (rx * rx) + (dy * dy) / (ry * ry) <= 1.2
      }
      case 'line':
        return (
          this.distToSegment(
            { x: wx, y: wy },
            { x: el.x, y: el.y },
            { x: el.x + el.w, y: el.y + el.h }
          ) < 8
        )
      case 'freedraw':
        return el.points.some((p) => Math.hypot(p.x - wx, p.y - wy) < 12)
      case 'text':
        return wx >= el.x && wx <= el.x + el.w && wy >= el.y && wy <= el.y + el.h
    }
    return false
  }

  private seededRandom(seed: number): () => number {
    let s = seed
    return () => {
      s = (s * 16807) % 2147483647
      return s / 2147483647 - 0.5
    }
  }

  private roughLine(
    ctx: CanvasRenderingContext2D,
    x1: number,
    y1: number,
    x2: number,
    y2: number,
    seed = 1
  ): void {
    const len = Math.hypot(x2 - x1, y2 - y1)
    const seg = Math.max(2, Math.floor(len / 12))
    const dx = (x2 - x1) / seg
    const dy = (y2 - y1) / seg
    const rnd = this.seededRandom(seed)
    ctx.beginPath()
    ctx.moveTo(x1, y1)
    for (let i = 1; i < seg; i++) {
      ctx.lineTo(x1 + dx * i + rnd() * 2.5, y1 + dy * i + rnd() * 2.5)
    }
    ctx.lineTo(x2, y2)
    ctx.stroke()
  }

  private roughRect(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    w: number,
    h: number,
    seed = 1
  ): void {
    this.roughLine(ctx, x, y, x + w, y, seed)
    this.roughLine(ctx, x + w, y, x + w, y + h, seed + 7)
    this.roughLine(ctx, x + w, y + h, x, y + h, seed + 13)
    this.roughLine(ctx, x, y + h, x, y, seed + 19)
  }

  private roughEllipse(
    ctx: CanvasRenderingContext2D,
    cx: number,
    cy: number,
    rx: number,
    ry: number,
    seed = 1
  ): void {
    const seg = 20
    const rnd = this.seededRandom(seed)
    ctx.beginPath()
    for (let i = 0; i <= seg; i++) {
      const a = (i / seg) * Math.PI * 2
      const px = cx + Math.cos(a) * rx + rnd() * 2
      const py = cy + Math.sin(a) * ry + rnd() * 2
      if (i === 0) ctx.moveTo(px, py)
      else ctx.lineTo(px, py)
    }
    ctx.closePath()
    ctx.stroke()
  }

  private drawElement(ctx: CanvasRenderingContext2D, el: WbElement): void {
    ctx.strokeStyle = el.color
    ctx.fillStyle = el.color
    ctx.lineWidth = el.strokeWidth
    ctx.lineCap = 'round'
    ctx.lineJoin = 'round'

    switch (el.type) {
      case 'rect': {
        if (el.w !== 0 && el.h !== 0) {
          this.roughRect(ctx, el.x, el.y, el.w, el.h, el.id.charCodeAt(3))
        }
        break
      }
      case 'ellipse': {
        if (el.w !== 0 && el.h !== 0) {
          this.roughEllipse(
            ctx,
            el.x + el.w / 2,
            el.y + el.h / 2,
            Math.abs(el.w) / 2,
            Math.abs(el.h) / 2,
            el.id.charCodeAt(3)
          )
        }
        break
      }
      case 'line': {
        if (el.w !== 0 || el.h !== 0) {
          this.roughLine(ctx, el.x, el.y, el.x + el.w, el.y + el.h, el.id.charCodeAt(3))
        }
        break
      }
      case 'freedraw': {
        const pts = el.points
        if (pts.length < 2) break
        ctx.beginPath()
        ctx.moveTo(pts[0].x, pts[0].y)
        for (let i = 1; i < pts.length; i++) {
          ctx.lineTo(pts[i].x, pts[i].y)
        }
        ctx.stroke()
        break
      }
      case 'text': {
        ctx.font = '20px sans-serif'
        ctx.textAlign = 'left'
        ctx.textBaseline = 'top'
        const lines = el.text.split('\n')
        const lh = 26
        lines.forEach((line, i) => {
          ctx.fillText(line, el.x, el.y + i * lh)
        })
        if (el.w === 0 && lines.length > 0) {
          const maxW = Math.max(...lines.map((l) => ctx.measureText(l).width))
          el.w = maxW
          el.h = lines.length * lh
        }
        break
      }
    }
  }

  private drawSelectionBox(ctx: CanvasRenderingContext2D, el: WbElement): void {
    ctx.save()
    ctx.strokeStyle = '#409eff'
    ctx.lineWidth = 1
    ctx.setLineDash([4, 4])

    let bx: number
    let by: number
    let bw: number
    let bh: number
    if (el.type === 'line') {
      bx = Math.min(el.x, el.x + el.w) - 6
      by = Math.min(el.y, el.y + el.h) - 6
      bw = Math.abs(el.w) + 12
      bh = Math.abs(el.h) + 12
    } else {
      bx = el.x - 4
      by = el.y - 4
      bw = (el.w || 0) + 8
      bh = (el.h || 0) + 8
    }

    ctx.strokeRect(bx, by, bw, bh)
    ctx.setLineDash([])

    ctx.fillStyle = '#409eff'
    const handles = [
      [bx, by],
      [bx + bw, by],
      [bx, by + bh],
      [bx + bw, by + bh]
    ]
    handles.forEach(([hx, hy]) => {
      ctx.fillRect(hx - 3, hy - 3, 6, 6)
    })
    ctx.restore()
  }

  private drawDotGrid(ctx: CanvasRenderingContext2D, state: { scale: number }): void {
    if (!this.engine) return
    const gridSize = 20
    const topLeft = this.engine.toWorldPoint(0, 0)
    const bottomRight = this.engine.toWorldPoint(this.rectWidth, this.rectHeight)

    const startX = Math.floor(topLeft.x / gridSize) * gridSize
    const startY = Math.floor(topLeft.y / gridSize) * gridSize

    ctx.fillStyle = '#dcdcdc'
    const radius = Math.max(0.8, 1.2 / state.scale)

    for (let x = startX; x <= bottomRight.x; x += gridSize) {
      for (let y = startY; y <= bottomRight.y; y += gridSize) {
        ctx.beginPath()
        ctx.arc(x, y, radius, 0, Math.PI * 2)
        ctx.fill()
      }
    }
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

    this.drawDotGrid(ctx, state)

    this.elements.forEach((el) => {
      this.drawElement(ctx, el)
      if (el.selected) this.drawSelectionBox(ctx, el)
    })

    ctx.restore()
  }

  private deselectAll(): void {
    this.elements.forEach((el) => (el.selected = false))
  }

  private handleMouseDown(e: MouseEvent): void {
    if (e.button !== 0) return
    if (this.isSpacePressed) return
    if (!this.engine) return

    const world = this.engine.toWorldPoint(e.offsetX, e.offsetY)
    const currentTool = this.tool()

    if (currentTool === 'select') {
      e.stopPropagation()
      for (let i = this.elements.length - 1; i >= 0; i--) {
        const el = this.elements[i]
        if (this.hitTest(el, world.x, world.y)) {
          this.deselectAll()
          el.selected = true
          this.dragState = {
            type: 'move',
            el,
            offsetX: world.x - el.x,
            offsetY: world.y - el.y
          }
          this.draw()
          return
        }
      }
      this.deselectAll()
      this.draw()
      return
    }

    e.stopPropagation()
    this.deselectAll()

    if (currentTool === 'freedraw') {
      const newEl: FreedrawElement = {
        id: this.generateId(),
        type: 'freedraw',
        x: world.x,
        y: world.y,
        w: 0,
        h: 0,
        points: [{ x: world.x, y: world.y }],
        color: this.currentColor(),
        strokeWidth: 2,
        selected: false
      }
      this.elements.push(newEl)
      this.dragState = { type: 'create', el: newEl }
    } else if (currentTool === 'rect' || currentTool === 'ellipse' || currentTool === 'line') {
      const newEl: WbElement = {
        id: this.generateId(),
        type: currentTool,
        x: world.x,
        y: world.y,
        w: 0,
        h: 0,
        color: this.currentColor(),
        strokeWidth: 2,
        selected: false
      }
      this.elements.push(newEl)
      this.dragState = { type: 'create', el: newEl, startX: world.x, startY: world.y }
    } else if (currentTool === 'text') {
      const text = window.prompt('请输入文本', '文本')
      if (text) {
        const newEl: TextElement = {
          id: this.generateId(),
          type: 'text',
          x: world.x,
          y: world.y,
          w: 0,
          h: 0,
          text,
          color: this.currentColor(),
          strokeWidth: 0,
          selected: true
        }
        this.elements.push(newEl)
        this.elementCount.set(this.elements.length)
        this.draw()
      }
    }
  }

  private handleMouseMove(e: MouseEvent): void {
    if (!this.dragState || !this.engine || !this.canvas) return
    const rect = this.canvas.getBoundingClientRect()
    const world = this.engine.toWorldPoint(e.clientX - rect.left, e.clientY - rect.top)

    if (this.dragState.type === 'move' && this.dragState.el) {
      this.dragState.el.x = world.x - (this.dragState.offsetX || 0)
      this.dragState.el.y = world.y - (this.dragState.offsetY || 0)
      this.draw()
    } else if (this.dragState.type === 'create' && this.dragState.el) {
      const el = this.dragState.el
      if (el.type === 'freedraw') {
        el.points.push({ x: world.x, y: world.y })
        const xs = el.points.map((p) => p.x)
        const ys = el.points.map((p) => p.y)
        el.x = Math.min(...xs)
        el.y = Math.min(...ys)
        el.w = Math.max(...xs) - el.x
        el.h = Math.max(...ys) - el.y
      } else if (el.type === 'rect' || el.type === 'ellipse') {
        el.x = Math.min(this.dragState.startX || 0, world.x)
        el.y = Math.min(this.dragState.startY || 0, world.y)
        el.w = Math.abs(world.x - (this.dragState.startX || 0))
        el.h = Math.abs(world.y - (this.dragState.startY || 0))
      } else if (el.type === 'line') {
        el.w = world.x - el.x
        el.h = world.y - el.y
      }
      this.draw()
    }
  }

  private handleMouseUp(): void {
    if (this.dragState?.type === 'create' && this.dragState.el) {
      const el = this.dragState.el
      if (
        (el.type === 'rect' || el.type === 'ellipse') &&
        (Math.abs(el.w) < 5 || Math.abs(el.h) < 5)
      ) {
        this.elements = this.elements.filter((e) => e.id !== el.id)
      } else if (el.type === 'line' && Math.abs(el.w) < 3 && Math.abs(el.h) < 3) {
        this.elements = this.elements.filter((e) => e.id !== el.id)
      }
      this.elementCount.set(this.elements.length)
    }
    this.dragState = null
  }
}
