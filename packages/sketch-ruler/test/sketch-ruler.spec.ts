import { Component, inject } from '@angular/core'
import { TestBed } from '@angular/core/testing'
import { By } from '@angular/platform-browser'
import { SketchRuleComponent } from '../src/components/sketch-rule/sketch-rule.component'
import { RULER_CONTEXT } from '../src/state/ruler-context'
import { definePlugin } from '../src/plugins'
import { flushMicrotasks, installCanvasMock, renderComponent } from './test-utils'

@Component({
  standalone: true,
  selector: 'test-context-child',
  imports: [],
  template: `<span class="ctx-scale">{{ ctx.scale() }}</span>`
})
class ContextChildComponent {
  readonly ctx = inject(RULER_CONTEXT)
}

@Component({
  standalone: true,
  imports: [SketchRuleComponent, ContextChildComponent],
  template: `
    <sketch-rule
      #ruler
      [width]="800"
      [height]="600"
      [canvasWidth]="1000"
      [canvasHeight]="1000"
      [thick]="20"
      [autoCenter]="false"
      [initialOffset]="offset"
    >
      <div class="projected-content">content</div>
      <div slot="toolbar" class="toolbar-slot">
        <button class="zoom-in-btn" (click)="ruler.zoomIn()">+</button>
        <span class="toolbar-scale">{{ ruler.scale() }}</span>
      </div>
      <test-context-child />
    </sketch-rule>
  `
})
class HostComponent {
  offset = { x: 0, y: 0 }
}

const BASE_INPUTS = {
  autoCenter: false,
  initialOffset: { x: 0, y: 0 },
  width: 800,
  height: 600,
  canvasWidth: 1000,
  canvasHeight: 1000,
  thick: 20
}

describe('SketchRuleComponent', () => {
  beforeEach(() => {
    installCanvasMock()
    TestBed.configureTestingModule({ imports: [SketchRuleComponent, HostComponent] })
  })

  it('renders root, canvas and rulers', () => {
    const fixture = renderComponent(SketchRuleComponent, BASE_INPUTS)
    const el = fixture.nativeElement as HTMLElement
    expect(el.querySelector('.sketch-ruler')).toBeTruthy()
    expect(el.querySelector('.canvasedit-parent')).toBeTruthy()
    expect(el.querySelector('.canvasedit')).toBeTruthy()
    expect(el.querySelectorAll('canvas.ruler').length).toBe(2)
    expect(el.querySelector('.corner')).toBeTruthy()
    fixture.destroy()
  })

  it('hides rulers and corner when showRuler is false', () => {
    const fixture = renderComponent(SketchRuleComponent, { ...BASE_INPUTS, showRuler: false })
    const el = fixture.nativeElement as HTMLElement
    expect(el.querySelectorAll('canvas.ruler').length).toBe(0)
    expect(el.querySelector('.corner')).toBeNull()
    fixture.destroy()
  })

  it('projects default content and toolbar slot, toolbar template ref can drive zoom', async () => {
    const fixture = renderComponent(HostComponent)
    const el = fixture.nativeElement as HTMLElement
    expect(el.querySelector('.projected-content')?.textContent).toBe('content')
    expect(el.querySelector('.sketch-ruler-toolbar .toolbar-slot')).toBeTruthy()

    const ruler = fixture.debugElement.query(By.directive(SketchRuleComponent))
      .componentInstance as SketchRuleComponent
    expect(el.querySelector('.toolbar-scale')?.textContent).toBe('1')

    const btn = el.querySelector('.zoom-in-btn') as HTMLButtonElement
    btn.click()
    await flushMicrotasks()
    fixture.detectChanges()
    await fixture.whenStable()
    expect(ruler.scale()).toBe(1.25)
    expect(el.querySelector('.toolbar-scale')?.textContent).toBe('1.25')
    fixture.destroy()
  })

  it('provides RULER_CONTEXT to projected content', () => {
    const fixture = renderComponent(HostComponent)
    const el = fixture.nativeElement as HTMLElement
    expect(el.querySelector('.ctx-scale')?.textContent).toBe('1')
    fixture.destroy()
  })

  it('zoomIn / zoomOut / reset / setTransform / zoomToPreset', async () => {
    const fixture = renderComponent(SketchRuleComponent, {
      ...BASE_INPUTS,
      zoomStep: 0.25,
      maxZoom: 2
    })
    const comp = fixture.componentInstance

    await comp.zoomIn()
    expect(comp.scale()).toBe(1.25)

    await comp.zoomOut()
    expect(comp.scale()).toBe(1)

    comp.setTransform({ scale: 1.5, x: 10, y: 20 })
    expect(comp.scale()).toBe(1.5)
    expect(comp.offset()).toEqual({ x: 10, y: 20 })

    comp.reset()
    expect(comp.scale()).toBe(1)
    expect(comp.offset()).toEqual({ x: 0, y: 0 })

    await comp.zoomToPreset(1.75)
    expect(comp.scale()).toBe(1.75)

    await comp.zoomToPreset(10)
    expect(comp.scale()).toBe(2)
    fixture.destroy()
  })

  it('emits scaleChange / offsetChange / zoomChange when transform changes', async () => {
    const fixture = renderComponent(SketchRuleComponent, BASE_INPUTS)
    const comp = fixture.componentInstance
    const scales: number[] = []
    const offsets: Array<{ x: number; y: number }> = []
    const zooms: Array<{ scale: number; x: number; y: number }> = []
    comp.scaleChange.subscribe((v) => scales.push(v))
    comp.offsetChange.subscribe((v) => offsets.push(v))
    comp.zoomChange.subscribe((v) => zooms.push(v))

    comp.setTransform({ scale: 2, x: 5, y: 6 })
    fixture.detectChanges()
    expect(scales).toEqual([2])
    expect(offsets).toEqual([{ x: 5, y: 6 }])
    expect(zooms).toEqual([{ scale: 2, x: 5, y: 6 }])
    fixture.destroy()
  })

  it('syncs external scale prop into engine', () => {
    const fixture = renderComponent(SketchRuleComponent, BASE_INPUTS)
    const comp = fixture.componentInstance
    expect(comp.scale()).toBe(1)

    fixture.componentRef.setInput('scale', 2)
    fixture.detectChanges()
    expect(comp.engine.getState().scale).toBe(2)
    expect(comp.scale()).toBe(2)
    fixture.destroy()
  })

  it('toggles reference lines via corner click', () => {
    const fixture = renderComponent(SketchRuleComponent, {
      ...BASE_INPUTS,
      lines: { h: [100], v: [] }
    })
    const comp = fixture.componentInstance
    const clicks: boolean[] = []
    const changes: boolean[] = []
    comp.cornerClick.subscribe((v) => clicks.push(v))
    comp.isShowReferLineChange.subscribe((v) => changes.push(v))

    const el = fixture.nativeElement as HTMLElement
    expect(el.querySelectorAll('.h-container .line').length).toBe(1)

    const corner = el.querySelector('.corner') as HTMLElement
    corner.click()
    fixture.detectChanges()
    expect(comp.showReferLine()).toBe(false)
    expect(clicks).toEqual([false])
    expect(changes).toEqual([false])
    expect(el.querySelectorAll('.lines').length).toBe(0)

    corner.click()
    fixture.detectChanges()
    expect(comp.showReferLine()).toBe(true)
    expect(clicks).toEqual([false, true])
    fixture.destroy()
  })

  it('syncs isShowReferLine input', () => {
    const fixture = renderComponent(SketchRuleComponent, {
      ...BASE_INPUTS,
      isShowReferLine: false
    })
    expect(fixture.componentInstance.showReferLine()).toBe(false)
    fixture.componentRef.setInput('isShowReferLine', true)
    fixture.detectChanges()
    expect(fixture.componentInstance.showReferLine()).toBe(true)
    fixture.destroy()
  })

  it('renders lines from lines input and keeps line ids when positions match', () => {
    const fixture = renderComponent(SketchRuleComponent, {
      ...BASE_INPUTS,
      lines: { h: [100, 250], v: [500] }
    })
    const comp = fixture.componentInstance
    const el = fixture.nativeElement as HTMLElement
    expect(el.querySelectorAll('.h-container .line').length).toBe(2)
    expect(el.querySelectorAll('.v-container .line').length).toBe(1)

    const id250 = comp.guideLines().find((l) => l.orientation === 'h' && l.position === 250)?.id
    fixture.componentRef.setInput('lines', { h: [250], v: [] })
    fixture.detectChanges()
    fixture.detectChanges()
    expect(comp.guideLines()).toHaveLength(1)
    expect(comp.guideLines()[0].id).toBe(id250)
    expect(el.querySelectorAll('.h-container .line').length).toBe(1)
    fixture.destroy()
  })

  it('handles add / update / delete line and emits linesChange + plugin hooks', () => {
    const onLineCreate = vi.fn()
    const onLineMove = vi.fn()
    const onLineDelete = vi.fn()
    const plugin = definePlugin(() => ({
      name: 'line-hooks',
      onLineCreate,
      onLineMove,
      onLineDelete
    }))()
    const fixture = renderComponent(SketchRuleComponent, {
      ...BASE_INPUTS,
      plugins: [plugin]
    })
    const comp = fixture.componentInstance
    const emitted: Array<{ h: number[]; v: number[] }> = []
    comp.linesChange.subscribe((v) => emitted.push(v))

    comp.handleAddLine({ orientation: 'h', position: 120, visible: true, locked: false })
    expect(comp.guideLines()).toHaveLength(1)
    const id = comp.guideLines()[0].id
    expect(onLineCreate).toHaveBeenCalledTimes(1)
    expect(emitted[emitted.length - 1]).toEqual({ h: [120], v: [] })

    comp.handleUpdateLine(id, 180)
    expect(comp.guideLines()[0].position).toBe(180)
    expect(onLineMove).toHaveBeenCalledWith(expect.objectContaining({ from: 120, to: 180 }))
    expect(emitted[emitted.length - 1]).toEqual({ h: [180], v: [] })

    comp.handleDeleteLine(id)
    expect(comp.guideLines()).toHaveLength(0)
    expect(onLineDelete).toHaveBeenCalledTimes(1)
    expect(emitted[emitted.length - 1]).toEqual({ h: [], v: [] })
    fixture.destroy()
  })

  it('runs plugin beforeZoom / afterZoom; cancel aborts zoom', async () => {
    const beforeZoom = vi.fn()
    const afterZoom = vi.fn()
    const cancelPlugin = definePlugin(() => ({
      name: 'cancel-zoom',
      priority: 10,
      beforeZoom(ctx: { cancel: () => void }) {
        ctx.cancel()
      }
    }))()
    const spyPlugin = definePlugin(() => ({
      name: 'spy-zoom',
      priority: 20,
      beforeZoom,
      afterZoom
    }))()

    const fixture = renderComponent(SketchRuleComponent, {
      ...BASE_INPUTS,
      plugins: [spyPlugin, cancelPlugin]
    })
    const comp = fixture.componentInstance
    await comp.zoomIn()
    expect(beforeZoom).toHaveBeenCalled()
    expect(comp.scale()).toBe(1)
    expect(afterZoom).not.toHaveBeenCalled()
    fixture.destroy()
  })

  it('calls beforeZoom / afterZoom when allowed', async () => {
    const beforeZoom = vi.fn()
    const afterZoom = vi.fn()
    const plugin = definePlugin(() => ({ name: 'spy', beforeZoom, afterZoom }))()
    const fixture = renderComponent(SketchRuleComponent, {
      ...BASE_INPUTS,
      plugins: [plugin]
    })
    const comp = fixture.componentInstance
    await comp.zoomIn()
    expect(beforeZoom).toHaveBeenCalledTimes(1)
    expect(afterZoom).toHaveBeenCalledWith(expect.objectContaining({ from: 1, to: 1.25 }))
    expect(comp.scale()).toBe(1.25)
    fixture.destroy()
  })

  it('drag existing guide line updates position and emits linesChange', () => {
    const fixture = renderComponent(SketchRuleComponent, {
      ...BASE_INPUTS,
      canvasHeight: 400,
      lines: { h: [100], v: [] }
    })
    const comp = fixture.componentInstance
    const emitted: Array<{ h: number[]; v: number[] }> = []
    comp.linesChange.subscribe((v) => emitted.push(v))

    const el = fixture.nativeElement as HTMLElement
    const lineEl = el.querySelector('.h-container .line') as HTMLElement
    expect(lineEl).toBeTruthy()

    lineEl.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, clientY: 100 }))
    document.dispatchEvent(new MouseEvent('mousemove', { bubbles: true, clientY: 150 }))
    document.dispatchEvent(new MouseEvent('mouseup', { bubbles: true, clientY: 150 }))
    fixture.detectChanges()

    expect(comp.guideLines()[0].position).toBe(150)
    expect(emitted[emitted.length - 1]).toEqual({ h: [150], v: [] })
    fixture.destroy()
  })

  it('deletes guide line when dragged out of canvas', () => {
    const fixture = renderComponent(SketchRuleComponent, {
      ...BASE_INPUTS,
      canvasHeight: 400,
      lines: { h: [100], v: [] }
    })
    const comp = fixture.componentInstance
    const el = fixture.nativeElement as HTMLElement
    const lineEl = el.querySelector('.h-container .line') as HTMLElement

    lineEl.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, clientY: 100 }))
    document.dispatchEvent(new MouseEvent('mousemove', { bubbles: true, clientY: 600 }))
    document.dispatchEvent(new MouseEvent('mouseup', { bubbles: true, clientY: 600 }))
    fixture.detectChanges()

    expect(comp.guideLines()).toHaveLength(0)
    fixture.destroy()
  })

  it('creates guide line by dragging from ruler with preview label', () => {
    const fixture = renderComponent(SketchRuleComponent, {
      ...BASE_INPUTS,
      canvasHeight: 400,
      lines: { h: [], v: [] }
    })
    const comp = fixture.componentInstance
    const emitted: Array<{ h: number[]; v: number[] }> = []
    comp.linesChange.subscribe((v) => emitted.push(v))

    const el = fixture.nativeElement as HTMLElement
    const canvas = el.querySelector('.h-container canvas') as HTMLCanvasElement

    canvas.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, clientY: 100 }))
    fixture.detectChanges()
    expect(el.querySelector('.preview-line')).toBeTruthy()
    expect(el.querySelector('.preview-label')?.textContent).toContain('100')

    document.dispatchEvent(new MouseEvent('mousemove', { bubbles: true, clientY: 160 }))
    fixture.detectChanges()
    expect(el.querySelector('.preview-label')?.textContent).toContain('160')

    document.dispatchEvent(new MouseEvent('mouseup', { bubbles: true, clientY: 160 }))
    fixture.detectChanges()

    expect(el.querySelector('.preview-line')).toBeNull()
    expect(comp.guideLines()).toHaveLength(1)
    expect(comp.guideLines()[0].position).toBe(160)
    expect(comp.guideLines()[0].orientation).toBe('h')
    expect(emitted[emitted.length - 1]).toEqual({ h: [160], v: [] })
    fixture.destroy()
  })

  it('does not create or drag lines when lockLine is true', () => {
    const fixture = renderComponent(SketchRuleComponent, {
      ...BASE_INPUTS,
      canvasHeight: 400,
      lockLine: true,
      lines: { h: [100], v: [] }
    })
    const comp = fixture.componentInstance
    const el = fixture.nativeElement as HTMLElement

    const canvas = el.querySelector('.h-container canvas') as HTMLCanvasElement
    canvas.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, clientY: 100 }))
    document.dispatchEvent(new MouseEvent('mouseup', { bubbles: true, clientY: 100 }))
    fixture.detectChanges()
    expect(el.querySelector('.preview-line')).toBeNull()
    expect(comp.guideLines()).toHaveLength(1)

    const lineEl = el.querySelector('.h-container .line') as HTMLElement
    lineEl.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, clientY: 100 }))
    document.dispatchEvent(new MouseEvent('mousemove', { bubbles: true, clientY: 180 }))
    document.dispatchEvent(new MouseEvent('mouseup', { bubbles: true, clientY: 180 }))
    fixture.detectChanges()
    expect(comp.guideLines()[0].position).toBe(100)
    fixture.destroy()
  })

  it('creates vertical guide line from vertical ruler', () => {
    const fixture = renderComponent(SketchRuleComponent, {
      ...BASE_INPUTS,
      canvasWidth: 500,
      lines: { h: [], v: [] }
    })
    const comp = fixture.componentInstance
    const el = fixture.nativeElement as HTMLElement
    const canvas = el.querySelector('.v-container canvas') as HTMLCanvasElement

    canvas.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, clientX: 120 }))
    document.dispatchEvent(new MouseEvent('mousemove', { bubbles: true, clientX: 140 }))
    document.dispatchEvent(new MouseEvent('mouseup', { bubbles: true, clientX: 140 }))
    fixture.detectChanges()

    expect(comp.guideLines()).toHaveLength(1)
    expect(comp.guideLines()[0].orientation).toBe('v')
    expect(comp.guideLines()[0].position).toBe(140)
    fixture.destroy()
  })

  it('keeps independent engines for multiple instances', () => {
    const f1 = renderComponent(SketchRuleComponent, { ...BASE_INPUTS, scale: 1 })
    const f2 = renderComponent(SketchRuleComponent, { ...BASE_INPUTS, scale: 1 })
    const c1 = f1.componentInstance
    const c2 = f2.componentInstance

    expect(c1.engine).not.toBe(c2.engine)
    c1.setTransform({ scale: 2, x: 10, y: 20 })
    expect(c1.scale()).toBe(2)
    expect(c2.scale()).toBe(1)
    expect(c2.offset()).toEqual({ x: 0, y: 0 })
    f1.destroy()
    f2.destroy()
  })

  it('autoCenter fits canvas on initial render and reacts to size changes', () => {
    const fixture = renderComponent(SketchRuleComponent, {
      autoCenter: true,
      width: 1000,
      height: 800,
      canvasWidth: 1000,
      canvasHeight: 500,
      thick: 20,
      paddingRatio: 0.2
    })
    const comp = fixture.componentInstance
    const initialScale = comp.scale()
    expect(initialScale).toBeLessThan(1)

    fixture.componentRef.setInput('width', 500)
    fixture.detectChanges()
    expect(comp.scale()).toBeLessThan(initialScale)
    fixture.destroy()
  })
})
