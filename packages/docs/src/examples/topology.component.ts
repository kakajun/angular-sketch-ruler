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

type NodeType =
  | 'server'
  | 'database'
  | 'switch'
  | 'router'
  | 'firewall'
  | 'loadbalancer'
  | 'cloud'
  | 'user'
  | 'internet'
  | 'storage'

interface TopoNode {
  id: string
  x: number
  y: number
  w: number
  h: number
  label: string
  type: NodeType
  color: string
  meta?: string
}

interface TopoEdge {
  from: string
  to: string
  label?: string
}

interface SceneData {
  id: string
  label: string
  nodes: TopoNode[]
  edges: TopoEdge[]
}

const scenesData: SceneData[] = [
  {
    id: 'server',
    label: '服务器拓扑',
    nodes: [
      {
        id: 'user',
        x: 400,
        y: 40,
        w: 80,
        h: 40,
        label: '用户端',
        type: 'user',
        color: '#909399'
      },
      {
        id: 'cdn',
        x: 400,
        y: 130,
        w: 100,
        h: 50,
        label: 'CDN 节点',
        type: 'cloud',
        color: '#409eff',
        meta: '边缘加速'
      },
      {
        id: 'gw',
        x: 400,
        y: 240,
        w: 100,
        h: 50,
        label: 'API 网关',
        type: 'server',
        color: '#409eff',
        meta: 'Kong'
      },
      {
        id: 'lb',
        x: 400,
        y: 340,
        w: 120,
        h: 60,
        label: '负载均衡',
        type: 'loadbalancer',
        color: '#13c2c2',
        meta: 'Nginx'
      },
      {
        id: 'svc1',
        x: 180,
        y: 460,
        w: 120,
        h: 60,
        label: '订单服务',
        type: 'server',
        color: '#409eff',
        meta: 'Cluster A'
      },
      {
        id: 'svc2',
        x: 340,
        y: 460,
        w: 120,
        h: 60,
        label: '支付服务',
        type: 'server',
        color: '#409eff',
        meta: 'Cluster A'
      },
      {
        id: 'svc3',
        x: 500,
        y: 460,
        w: 120,
        h: 60,
        label: '库存服务',
        type: 'server',
        color: '#409eff',
        meta: 'Cluster B'
      },
      {
        id: 'svc4',
        x: 660,
        y: 460,
        w: 120,
        h: 60,
        label: '用户服务',
        type: 'server',
        color: '#409eff',
        meta: 'Cluster B'
      },
      {
        id: 'db1',
        x: 220,
        y: 600,
        w: 110,
        h: 55,
        label: '订单 DB',
        type: 'database',
        color: '#722ed1',
        meta: 'MySQL 主'
      },
      {
        id: 'db2',
        x: 380,
        y: 600,
        w: 110,
        h: 55,
        label: '支付 DB',
        type: 'database',
        color: '#722ed1',
        meta: 'MySQL 主'
      },
      {
        id: 'cache',
        x: 540,
        y: 600,
        w: 110,
        h: 55,
        label: '缓存集群',
        type: 'storage',
        color: '#faad14',
        meta: 'Redis Cluster'
      },
      {
        id: 'mq',
        x: 700,
        y: 600,
        w: 110,
        h: 55,
        label: '消息队列',
        type: 'storage',
        color: '#fa541c',
        meta: 'Kafka'
      }
    ],
    edges: [
      { from: 'user', to: 'cdn', label: 'HTTPS' },
      { from: 'cdn', to: 'gw', label: '80/443' },
      { from: 'gw', to: 'lb', label: '10Gbps' },
      { from: 'lb', to: 'svc1', label: '轮询' },
      { from: 'lb', to: 'svc2', label: '轮询' },
      { from: 'lb', to: 'svc3', label: '轮询' },
      { from: 'lb', to: 'svc4', label: '轮询' },
      { from: 'svc1', to: 'db1', label: 'TCP' },
      { from: 'svc2', to: 'db2', label: 'TCP' },
      { from: 'svc3', to: 'cache', label: 'TCP' },
      { from: 'svc4', to: 'mq', label: 'TCP' }
    ]
  },
  {
    id: 'network',
    label: '网络设备拓扑',
    nodes: [
      {
        id: 'internet',
        x: 400,
        y: 40,
        w: 120,
        h: 50,
        label: 'Internet',
        type: 'internet',
        color: '#909399'
      },
      {
        id: 'fw1',
        x: 320,
        y: 150,
        w: 100,
        h: 60,
        label: '主防火墙',
        type: 'firewall',
        color: '#f5222d',
        meta: 'HA'
      },
      {
        id: 'fw2',
        x: 480,
        y: 150,
        w: 100,
        h: 60,
        label: '备防火墙',
        type: 'firewall',
        color: '#f5222d',
        meta: 'HA'
      },
      {
        id: 'core1',
        x: 280,
        y: 280,
        w: 120,
        h: 60,
        label: '核心交换机-A',
        type: 'switch',
        color: '#52c41a',
        meta: '40G'
      },
      {
        id: 'core2',
        x: 500,
        y: 280,
        w: 120,
        h: 60,
        label: '核心交换机-B',
        type: 'switch',
        color: '#52c41a',
        meta: '40G'
      },
      {
        id: 'aggr1',
        x: 100,
        y: 420,
        w: 120,
        h: 55,
        label: '汇聚-办公',
        type: 'switch',
        color: '#73d13d',
        meta: '10G'
      },
      {
        id: 'aggr2',
        x: 340,
        y: 420,
        w: 120,
        h: 55,
        label: '汇聚-生产',
        type: 'switch',
        color: '#73d13d',
        meta: '10G'
      },
      {
        id: 'aggr3',
        x: 580,
        y: 420,
        w: 120,
        h: 55,
        label: '汇聚-研发',
        type: 'switch',
        color: '#73d13d',
        meta: '10G'
      },
      {
        id: 'router1',
        x: 760,
        y: 280,
        w: 100,
        h: 60,
        label: '边界路由',
        type: 'router',
        color: '#fa8c16',
        meta: 'BGP'
      },
      {
        id: 'srv1',
        x: 60,
        y: 560,
        w: 100,
        h: 50,
        label: '办公服务器',
        type: 'server',
        color: '#409eff'
      },
      {
        id: 'srv2',
        x: 300,
        y: 560,
        w: 100,
        h: 50,
        label: '生产服务器',
        type: 'server',
        color: '#409eff'
      },
      {
        id: 'srv3',
        x: 540,
        y: 560,
        w: 100,
        h: 50,
        label: '研发服务器',
        type: 'server',
        color: '#409eff'
      }
    ],
    edges: [
      { from: 'internet', to: 'fw1', label: '10G' },
      { from: 'internet', to: 'fw2', label: '10G' },
      { from: 'fw1', to: 'core1', label: '10G' },
      { from: 'fw2', to: 'core2', label: '10G' },
      { from: 'core1', to: 'core2', label: '40G 堆叠' },
      { from: 'core1', to: 'aggr1', label: '10G' },
      { from: 'core1', to: 'aggr2', label: '10G' },
      { from: 'core2', to: 'aggr2', label: '10G' },
      { from: 'core2', to: 'aggr3', label: '10G' },
      { from: 'core2', to: 'router1', label: '10G' },
      { from: 'aggr1', to: 'srv1', label: '1G' },
      { from: 'aggr2', to: 'srv2', label: '1G' },
      { from: 'aggr3', to: 'srv3', label: '1G' }
    ]
  }
]

@Component({
  selector: 'demo-topology',
  standalone: true,
  template: `
    <div class="topo-wrapper">
      <div class="topo-description">
        说明：该案例展示了如何在拓扑图/网络图中直接使用 @sketch-ruler/core 的 TransformEngine 与
        @sketch-ruler/canvas 的 InputManager，实现画布的缩放（Ctrl + 滚轮）与平移（空格 +
        鼠标拖动），并在 Canvas 2D 上绘制服务器拓扑与网络设备拓扑，节点可拖拽、连线带带宽标签。
      </div>
      <div class="topo-toolbar">
        <div class="topo-scene-group">
          @for (scene of scenes; track scene.id) {
            <button
              type="button"
              [class]="'topo-scene-btn' + (currentScene() === scene.id ? ' active' : '')"
              (click)="switchScene(scene.id)"
            >
              {{ scene.label }}
            </button>
          }
        </div>
        <div class="topo-divider"></div>
        @if (selectedNode(); as node) {
          <div class="topo-info">
            <span class="topo-info-label">选中:</span>
            <span class="topo-info-value">{{ node.label }} ({{ node.type }})</span>
          </div>
        }
        <div class="topo-spacer"></div>
        <div class="topo-hud-inline">
          <span>缩放: {{ scalePercent() }}%</span>
        </div>
      </div>
      <div [class]="'topo-canvas-wrapper ' + cursorClass()" #wrapper>
        <canvas #canvas></canvas>
      </div>
    </div>
  `,
  styleUrl: './topology.component.css'
})
export class TopologyComponent implements AfterViewInit, OnDestroy {
  readonly scenes = scenesData
  readonly currentScene = signal('server')
  readonly scale = signal(1)
  readonly cursorClass = signal('')
  readonly selectedId = signal<string | null>(null)
  readonly scalePercent = computed(() => (this.scale() * 100).toFixed(0))
  readonly selectedNode = computed<TopoNode | null>(() => {
    const id = this.selectedId()
    if (!id) return null
    const scene = scenesData.find((s) => s.id === this.currentScene())
    return scene?.nodes.find((n) => n.id === id) ?? null
  })

  private readonly canvasRef = viewChild<ElementRef<HTMLCanvasElement>>('canvas')
  private readonly wrapperRef = viewChild<ElementRef<HTMLDivElement>>('wrapper')

  private nodes: TopoNode[] = scenesData[0].nodes.map((n) => ({ ...n }))
  private edges: TopoEdge[] = [...scenesData[0].edges]

  private canvas: HTMLCanvasElement | null = null
  private engine: TransformEngine | null = null
  private inputManager: InputManager | null = null
  private unsubscribe: (() => void) | null = null
  private resizeListener: (() => void) | null = null
  private rectWidth = 0
  private rectHeight = 0
  private dragNode: TopoNode | null = null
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

  switchScene(id: string): void {
    this.currentScene.set(id)
    this.selectedId.set(null)
    this.dragNode = null
    const scene = scenesData.find((s) => s.id === id)
    if (scene) {
      this.nodes = scene.nodes.map((n) => ({ ...n }))
      this.edges = [...scene.edges]
    }
    const { scale, x, y } = this.calculateInitialTransform()
    this.engine?.setTransform({ scale, x, y })
    this.draw()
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
        contentSize: { width: 900, height: 700 },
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
    const contentW = 900
    const contentH = 700
    const s = Math.min((this.rectWidth * 0.88) / contentW, (this.rectHeight * 0.88) / contentH)
    return {
      scale: s,
      x: (this.rectWidth - contentW * s) / 2,
      y: (this.rectHeight - contentH * s) / 2 + 20
    }
  }

  private hitTest(worldX: number, worldY: number): TopoNode | null {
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

  private drawNodeShape(ctx: CanvasRenderingContext2D, node: TopoNode, isSelected: boolean): void {
    const { x, y, w, h, type, color } = node
    const r = 6

    ctx.save()

    if (isSelected) {
      ctx.shadowColor = 'rgba(64, 158, 255, 0.45)'
      ctx.shadowBlur = 14
    }

    ctx.fillStyle = color
    ctx.strokeStyle = isSelected ? '#409eff' : '#fff'
    ctx.lineWidth = isSelected ? 2.5 : 1.5

    switch (type) {
      case 'database': {
        const ry = h * 0.25
        ctx.beginPath()
        ctx.ellipse(x + w / 2, y + ry, w / 2, ry, 0, 0, Math.PI * 2)
        ctx.fill()
        ctx.beginPath()
        ctx.ellipse(x + w / 2, y + ry, w / 2, ry, 0, 0, Math.PI * 2)
        ctx.stroke()
        ctx.fillRect(x, y + ry, w, h - ry * 2)
        ctx.strokeRect(x, y + ry, w, h - ry * 2)
        ctx.beginPath()
        ctx.ellipse(x + w / 2, y + h - ry, w / 2, ry, 0, 0, Math.PI * 2)
        ctx.fill()
        ctx.beginPath()
        ctx.ellipse(x + w / 2, y + h - ry, w / 2, ry, 0, 0, Math.PI)
        ctx.stroke()
        break
      }
      case 'router': {
        ctx.beginPath()
        ctx.moveTo(x + w / 2, y)
        ctx.lineTo(x + w, y + h / 2)
        ctx.lineTo(x + w / 2, y + h)
        ctx.lineTo(x, y + h / 2)
        ctx.closePath()
        ctx.fill()
        ctx.stroke()
        break
      }
      case 'firewall': {
        const cx = x + w / 2
        const cy = y + h / 2
        const sw = w * 0.4
        const sh = h * 0.4
        ctx.beginPath()
        ctx.moveTo(cx, cy - sh)
        ctx.bezierCurveTo(cx + sw, cy - sh * 0.5, cx + sw, cy + sh * 0.3, cx, cy + sh)
        ctx.bezierCurveTo(cx - sw, cy + sh * 0.3, cx - sw, cy - sh * 0.5, cx, cy - sh)
        ctx.closePath()
        ctx.fill()
        ctx.stroke()
        break
      }
      case 'loadbalancer': {
        const hx = w / 2
        const hy = h / 2
        const hw = w / 2 - 2
        const hh = h / 2 - 2
        ctx.beginPath()
        ctx.moveTo(x + hx + hw * 0.5, y + hy - hh)
        ctx.lineTo(x + hx + hw, y + hy - hh * 0.3)
        ctx.lineTo(x + hx + hw, y + hy + hh * 0.3)
        ctx.lineTo(x + hx + hw * 0.5, y + hy + hh)
        ctx.lineTo(x + hx - hw * 0.5, y + hy + hh)
        ctx.lineTo(x + hx - hw, y + hy + hh * 0.3)
        ctx.lineTo(x + hx - hw, y + hy - hh * 0.3)
        ctx.closePath()
        ctx.fill()
        ctx.stroke()
        break
      }
      default: {
        ctx.beginPath()
        ctx.roundRect(x, y, w, h, r)
        ctx.fill()
        ctx.stroke()
        break
      }
    }

    ctx.shadowColor = 'transparent'
    ctx.shadowBlur = 0

    ctx.fillStyle = '#fff'
    ctx.font = `bold ${12}px sans-serif`
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText(node.label, x + w / 2, y + h / 2 - (node.meta ? 7 : 0))

    if (node.meta) {
      ctx.fillStyle = 'rgba(255,255,255,0.85)'
      ctx.font = `10px sans-serif`
      ctx.fillText(node.meta, x + w / 2, y + h / 2 + 9)
    }

    ctx.restore()
  }

  private drawNode(ctx: CanvasRenderingContext2D, node: TopoNode): void {
    const isSelected = this.selectedId() === node.id
    this.drawNodeShape(ctx, node, isSelected)
  }

  private getEdgePoints(
    from: TopoNode,
    to: TopoNode
  ): { x1: number; y1: number; x2: number; y2: number } {
    const cx1 = from.x + from.w / 2
    const cy1 = from.y + from.h / 2
    const cx2 = to.x + to.w / 2
    const cy2 = to.y + to.h / 2

    let x1 = cx1
    let y1 = cy1
    let x2 = cx2
    let y2 = cy2

    const dx = cx2 - cx1
    const dy = cy2 - cy1
    const absDx = Math.abs(dx)
    const absDy = Math.abs(dy)

    if (absDx > absDy) {
      x1 = dx > 0 ? from.x + from.w : from.x
      y1 = cy1
      x2 = dx > 0 ? to.x : to.x + to.w
      y2 = cy2
    } else {
      x1 = cx1
      y1 = dy > 0 ? from.y + from.h : from.y
      x2 = cx2
      y2 = dy > 0 ? to.y : to.y + to.h
    }

    return { x1, y1, x2, y2 }
  }

  private drawEdge(ctx: CanvasRenderingContext2D, edge: TopoEdge): void {
    const from = this.nodes.find((n) => n.id === edge.from)
    const to = this.nodes.find((n) => n.id === edge.to)
    if (!from || !to) return

    const { x1, y1, x2, y2 } = this.getEdgePoints(from, to)

    const cp1x = x1 + (x2 - x1) * 0.5
    const cp1y = y1
    const cp2x = x2 - (x2 - x1) * 0.5
    const cp2y = y2

    ctx.save()
    ctx.strokeStyle = '#b0b0b0'
    ctx.lineWidth = 1.8
    ctx.beginPath()
    ctx.moveTo(x1, y1)
    ctx.bezierCurveTo(cp1x, cp1y, cp2x, cp2y, x2, y2)
    ctx.stroke()

    const arrowSize = 7
    const angle = Math.atan2(y2 - cp2y, x2 - cp2x)
    ctx.fillStyle = '#b0b0b0'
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
      const my = (y1 + y2) / 2 - 10
      ctx.font = '11px sans-serif'
      ctx.textAlign = 'center'
      ctx.textBaseline = 'bottom'
      const textW = ctx.measureText(edge.label).width + 8
      ctx.fillStyle = 'rgba(255,255,255,0.9)'
      ctx.fillRect(mx - textW / 2, my - 12, textW, 16)
      ctx.fillStyle = '#606266'
      ctx.fillText(edge.label, mx, my)
    }

    ctx.restore()
  }
}
