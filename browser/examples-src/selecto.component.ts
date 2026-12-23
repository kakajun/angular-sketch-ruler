import { Component, ElementRef, HostListener, signal, viewChild } from '@angular/core'
import {
  SketchRuleComponent,
  type LineType,
  type PaletteType,
  type ShadowType
} from 'angular-sketch-ruler'

interface CubeItem {
  id: number
  dx: number
  dy: number
  selected: boolean
}

interface BandRect {
  left: number
  top: number
  width: number
  height: number
}

type DragState =
  | {
      type: 'move'
      factor: number
      startClientX: number
      startClientY: number
      items: Array<{ id: number; dx: number; dy: number }>
    }
  | {
      type: 'band'
      startClientX: number
      startClientY: number
      factor: number
      baseLeft: number
      baseTop: number
      additive: boolean
      initialSelected: number[]
    }

@Component({
  selector: 'demo-selecto',
  standalone: true,
  imports: [SketchRuleComponent],
  template: `
    <div class="moveable app">
      <h1>Change the Moveable targets by selecting it.</h1>
      <p class="description">
        这是一个失败的例子, 此例子展示 Selecto 与 react-sketch-ruler 共存会有问题,
        因为react-sketch-ruler 依赖transform 跟 Selecto 天然不能共存
      </p>
      <div class="wrapper whitewrapper" [style.width.px]="width" [style.height.px]="height">
        <sketch-rule
          #ruler
          [thick]="thick"
          [width]="width"
          [height]="height"
          [canvasWidth]="canvasWidth"
          [canvasHeight]="canvasHeight"
          [showRuler]="true"
          [palette]="palette"
          [shadow]="shadow"
          [isShowReferLine]="true"
          [lines]="lines"
        >
          <div slot="toolbar" class="btns">
            <button type="button" (click)="$event.stopPropagation(); reset()">还原</button>
            <button type="button" (click)="$event.stopPropagation(); zoomIn()">放大</button>
            <button type="button" (click)="$event.stopPropagation(); zoomOut()">缩小</button>
          </div>
          <div
            data-type="page"
            class="selecto-page"
            [style.width.px]="canvasWidth"
            [style.height.px]="canvasHeight"
            (mousedown)="onElementsMouseDown($event)"
          >
            <div class="container">
              <div #elements class="elements selecto-area">
                @for (cube of cubes(); track cube.id) {
                  <div
                    [class]="'cube target' + (cube.selected ? ' selected' : '')"
                    [attr.data-id]="cube.id"
                    [style.transform]="'translate(' + cube.dx + 'px, ' + cube.dy + 'px)'"
                  ></div>
                }
                @if (selectionBox(); as box) {
                  <div
                    class="selecto-moveable-box"
                    [style.left.px]="box.left"
                    [style.top.px]="box.top"
                    [style.width.px]="box.width"
                    [style.height.px]="box.height"
                  ></div>
                }
                @if (band(); as b) {
                  <div
                    class="selecto-band"
                    [style.left.px]="b.left"
                    [style.top.px]="b.top"
                    [style.width.px]="b.width"
                    [style.height.px]="b.height"
                  ></div>
                }
              </div>
            </div>
          </div>
        </sketch-rule>
      </div>
    </div>
  `,
  styleUrl: './selecto.component.css'
})
export class SelectoComponent {
  readonly thick = 20
  readonly width = 770
  readonly height = 600
  readonly canvasWidth = 600
  readonly canvasHeight = 600
  readonly palette: PaletteType = { bgColor: 'transparent', guideLineColor: '#51d6a9' }
  readonly shadow: ShadowType = { x: 0, y: 0, width: 0, height: 0 }
  readonly lines: LineType = { h: [0, 250], v: [0, 500] }

  readonly cubes = signal<CubeItem[]>(
    Array.from({ length: 30 }, (_, i) => ({ id: i, dx: 0, dy: 0, selected: false }))
  )
  readonly band = signal<BandRect | null>(null)
  readonly selectionBox = signal<BandRect | null>(null)

  private readonly ruler = viewChild<SketchRuleComponent>('ruler')
  private readonly elementsRef = viewChild<ElementRef<HTMLElement>>('elements')
  private dragState: DragState | null = null

  onElementsMouseDown(event: MouseEvent): void {
    if (event.button !== 0) return
    const el = this.elementsRef()?.nativeElement
    if (!el) return
    event.preventDefault()

    const rect = el.getBoundingClientRect()
    const factor = rect.width / el.offsetWidth || 1
    const target = (event.target as HTMLElement | null)?.closest('.cube') as HTMLElement | null

    if (target) {
      const id = Number(target.getAttribute('data-id'))
      const add = event.shiftKey
      const isSelected = this.cubes().find((cube) => cube.id === id)?.selected ?? false
      if (add) {
        this.cubes.update((list) =>
          list.map((cube) => (cube.id === id ? { ...cube, selected: !cube.selected } : cube))
        )
      } else if (!isSelected) {
        this.cubes.update((list) => list.map((cube) => ({ ...cube, selected: cube.id === id })))
      }
      this.updateSelectionBox()
      const items = this.cubes()
        .filter((cube) => cube.selected)
        .map((cube) => ({ id: cube.id, dx: cube.dx, dy: cube.dy }))
      if (items.length > 0) {
        this.dragState = {
          type: 'move',
          factor,
          startClientX: event.clientX,
          startClientY: event.clientY,
          items
        }
      }
      return
    }

    const baseLeft = rect.left
    const baseTop = rect.top
    const initialSelected = this.cubes()
      .filter((cube) => cube.selected)
      .map((cube) => cube.id)
    if (!event.shiftKey) {
      this.cubes.update((list) =>
        list.map((cube) => (cube.selected ? { ...cube, selected: false } : cube))
      )
      this.updateSelectionBox()
    }
    this.dragState = {
      type: 'band',
      startClientX: event.clientX,
      startClientY: event.clientY,
      factor,
      baseLeft,
      baseTop,
      additive: event.shiftKey,
      initialSelected: event.shiftKey ? initialSelected : []
    }
    this.band.set({ left: 0, top: 0, width: 0, height: 0 })
  }

  @HostListener('document:mousemove', ['$event'])
  onDocumentMouseMove(event: MouseEvent): void {
    const drag = this.dragState
    if (!drag) return
    if (drag.type === 'move') {
      const deltaX = (event.clientX - drag.startClientX) / drag.factor
      const deltaY = (event.clientY - drag.startClientY) / drag.factor
      const snapshot = new Map(drag.items.map((item) => [item.id, item]))
      this.cubes.update((list) =>
        list.map((cube) => {
          const item = snapshot.get(cube.id)
          return item ? { ...cube, dx: item.dx + deltaX, dy: item.dy + deltaY } : cube
        })
      )
      this.updateSelectionBox()
      return
    }
    const el = this.elementsRef()?.nativeElement
    if (!el) return
    const left = Math.min(drag.startClientX, event.clientX)
    const top = Math.min(drag.startClientY, event.clientY)
    const width = Math.abs(event.clientX - drag.startClientX)
    const height = Math.abs(event.clientY - drag.startClientY)
    this.band.set({
      left: (left - drag.baseLeft) / drag.factor,
      top: (top - drag.baseTop) / drag.factor,
      width: width / drag.factor,
      height: height / drag.factor
    })
    this.bandScreenRect = { left, top, width, height }
  }

  @HostListener('document:mouseup')
  onDocumentMouseUp(): void {
    const drag = this.dragState
    this.dragState = null
    if (!drag || drag.type !== 'band') return
    const bandRect = this.bandScreenRect
    this.bandScreenRect = null
    this.band.set(null)

    const el = this.elementsRef()?.nativeElement
    if (!el || !bandRect || bandRect.width < 3 || bandRect.height < 3) {
      if (!drag.additive) {
        this.cubes.update((list) => list.map((cube) => ({ ...cube, selected: false })))
        this.updateSelectionBox()
      }
      return
    }

    const right = bandRect.left + bandRect.width
    const bottom = bandRect.top + bandRect.height
    const hitIds: number[] = []
    el.querySelectorAll<HTMLElement>('.cube').forEach((node) => {
      const r = node.getBoundingClientRect()
      const intersects =
        r.right >= bandRect.left && r.left <= right && r.bottom >= bandRect.top && r.top <= bottom
      if (intersects) {
        hitIds.push(Number(node.getAttribute('data-id')))
      }
    })
    const base = new Set(drag.additive ? drag.initialSelected : [])
    this.cubes.update((list) =>
      list.map((cube) => {
        if (hitIds.includes(cube.id)) {
          return { ...cube, selected: drag.additive ? !base.has(cube.id) : true }
        }
        return { ...cube, selected: drag.additive ? base.has(cube.id) : false }
      })
    )
    this.updateSelectionBox()
  }

  private updateSelectionBox(): void {
    const el = this.elementsRef()?.nativeElement
    const selected = this.cubes().filter((cube) => cube.selected)
    if (!el || selected.length === 0) {
      this.selectionBox.set(null)
      return
    }
    const nodes = new Map<number, HTMLElement>()
    el.querySelectorAll<HTMLElement>('.cube').forEach((node) => {
      nodes.set(Number(node.getAttribute('data-id')), node)
    })
    let minX = Infinity
    let minY = Infinity
    let maxX = -Infinity
    let maxY = -Infinity
    for (const cube of selected) {
      const node = nodes.get(cube.id)
      if (!node) continue
      const left = node.offsetLeft + cube.dx
      const top = node.offsetTop + cube.dy
      minX = Math.min(minX, left)
      minY = Math.min(minY, top)
      maxX = Math.max(maxX, left + node.offsetWidth)
      maxY = Math.max(maxY, top + node.offsetHeight)
    }
    if (!Number.isFinite(minX) || !Number.isFinite(minY)) {
      this.selectionBox.set(null)
      return
    }
    this.selectionBox.set({ left: minX, top: minY, width: maxX - minX, height: maxY - minY })
  }

  private bandScreenRect: { left: number; top: number; width: number; height: number } | null = null

  reset(): void {
    this.ruler()?.reset()
  }

  zoomIn(): void {
    void this.ruler()?.zoomIn()
  }

  zoomOut(): void {
    void this.ruler()?.zoomOut()
  }
}
