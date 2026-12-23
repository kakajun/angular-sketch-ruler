import { TestBed } from '@angular/core/testing'
import { RulerWrapperComponent } from '../src/components/ruler-wrapper/ruler-wrapper.component'
import type { FinalPaletteType } from '../src/types'
import { installCanvasMock, renderComponent } from './test-utils'

const PALETTE: FinalPaletteType = {
  bgColor: '#f6f7f9',
  tickColor: '#BABBBC',
  labelColor: '#7D8694',
  guideLineColor: '#51d6a9',
  guideLineLockedColor: '#d4d7dc',
  hoverBg: 'transparent',
  hoverColor: '#000',
  borderColor: '#eeeeef',
  shadowColor: '#e9f7fe',
  fontShadowColor: '#106ebe',
  guideLineStyle: 'dashed'
}

const BASE_INPUTS = {
  vertical: false,
  width: 800,
  height: 20,
  thick: 20,
  scale: 1,
  offset: { x: 0, y: 0 },
  lines: [],
  palette: PALETTE,
  showReferLine: true,
  canvasWidth: 1000,
  canvasHeight: 400,
  deleteLabel: '放开删除',
  lockLine: false
}

describe('RulerWrapperComponent', () => {
  beforeEach(() => {
    installCanvasMock()
    TestBed.configureTestingModule({ imports: [RulerWrapperComponent] })
  })

  it('renders horizontal ruler with styles and ruler canvas', () => {
    const fixture = renderComponent(RulerWrapperComponent, BASE_INPUTS)
    const el = fixture.nativeElement as HTMLElement
    expect(el.querySelector('.h-container')).toBeTruthy()
    const canvas = el.querySelector('canvas.ruler') as HTMLCanvasElement
    expect(canvas).toBeTruthy()
    expect(canvas.style.width).toBe('800px')
    expect(canvas.style.height).toBe('20px')
    expect(canvas.style.cursor).toBe('ns-resize')
    expect(canvas.style.borderBottom).toContain('1px solid rgb(238, 238, 239)')
    fixture.destroy()
  })

  it('renders vertical ruler with styles', () => {
    const fixture = renderComponent(RulerWrapperComponent, {
      ...BASE_INPUTS,
      vertical: true,
      width: 20,
      height: 600
    })
    const el = fixture.nativeElement as HTMLElement
    expect(el.querySelector('.v-container')).toBeTruthy()
    const canvas = el.querySelector('canvas.ruler') as HTMLCanvasElement
    expect(canvas.style.width).toBe('20px')
    expect(canvas.style.height).toBe('600px')
    expect(canvas.style.cursor).toBe('ew-resize')
    expect(canvas.style.borderRight).toContain('1px solid rgb(238, 238, 239)')
    fixture.destroy()
  })

  it('uses default cursor when lockLine is true', () => {
    const fixture = renderComponent(RulerWrapperComponent, { ...BASE_INPUTS, lockLine: true })
    const canvas = fixture.nativeElement.querySelector('canvas.ruler') as HTMLCanvasElement
    expect(canvas.style.cursor).toBe('default')
    fixture.destroy()
  })

  it('renders guide lines when showReferLine is true', () => {
    const fixture = renderComponent(RulerWrapperComponent, {
      ...BASE_INPUTS,
      lines: [
        { id: 'l1', orientation: 'h', position: 100, visible: true },
        { id: 'l2', orientation: 'h', position: 220, visible: true, locked: true }
      ]
    })
    const el = fixture.nativeElement as HTMLElement
    const lineEls = el.querySelectorAll('.line')
    expect(lineEls.length).toBe(2)
    expect(lineEls[0].querySelector('.line-label')?.textContent).toBe('100')
    // locked 参考线不显示标签
    expect(lineEls[1].querySelector('.line-label')).toBeNull()
    fixture.destroy()
  })

  it('hides guide lines when showReferLine is false', () => {
    const fixture = renderComponent(RulerWrapperComponent, {
      ...BASE_INPUTS,
      lines: [{ id: 'l1', orientation: 'h', position: 100, visible: true }],
      showReferLine: false
    })
    expect(fixture.nativeElement.querySelectorAll('.line').length).toBe(0)
    fixture.destroy()
  })

  it('emits addLine with snapped preview position after dragging from ruler', () => {
    const fixture = renderComponent(RulerWrapperComponent, BASE_INPUTS)
    const comp = fixture.componentInstance
    const added: Array<{ orientation: 'h' | 'v'; position: number }> = []
    comp.addLine.subscribe((line) =>
      added.push(line as { orientation: 'h' | 'v'; position: number })
    )

    const el = fixture.nativeElement as HTMLElement
    const canvas = el.querySelector('canvas.ruler') as HTMLCanvasElement
    canvas.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, clientY: 100 }))
    fixture.detectChanges()

    const preview = el.querySelector('.preview-line') as HTMLElement
    expect(preview).toBeTruthy()
    expect(el.querySelector('.preview-label')?.textContent).toBe('100')

    document.dispatchEvent(new MouseEvent('mousemove', { bubbles: true, clientY: 160 }))
    fixture.detectChanges()
    expect(el.querySelector('.preview-label')?.textContent).toBe('160')

    document.dispatchEvent(new MouseEvent('mouseup', { bubbles: true, clientY: 160 }))
    fixture.detectChanges()

    expect(el.querySelector('.preview-line')).toBeNull()
    expect(added).toEqual([{ orientation: 'h', position: 160, visible: true, locked: false }])
    fixture.destroy()
  })

  it('emits addLine with orientation v on vertical ruler', () => {
    const fixture = renderComponent(RulerWrapperComponent, {
      ...BASE_INPUTS,
      vertical: true,
      width: 20,
      height: 600,
      canvasWidth: 500
    })
    const comp = fixture.componentInstance
    const added: Array<{ orientation: 'h' | 'v'; position: number }> = []
    comp.addLine.subscribe((line) =>
      added.push(line as { orientation: 'h' | 'v'; position: number })
    )

    const canvas = fixture.nativeElement.querySelector('canvas.ruler') as HTMLCanvasElement
    canvas.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, clientX: 120 }))
    document.dispatchEvent(new MouseEvent('mousemove', { bubbles: true, clientX: 140 }))
    document.dispatchEvent(new MouseEvent('mouseup', { bubbles: true, clientX: 140 }))

    expect(added).toEqual([{ orientation: 'v', position: 140, visible: true, locked: false }])
    fixture.destroy()
  })

  it('does not add line when released over ruler area', () => {
    const fixture = renderComponent(RulerWrapperComponent, BASE_INPUTS)
    const comp = fixture.componentInstance
    const added: unknown[] = []
    comp.addLine.subscribe((line) => added.push(line))

    const canvas = fixture.nativeElement.querySelector('canvas.ruler') as HTMLCanvasElement
    canvas.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, clientY: 10 }))
    document.dispatchEvent(new MouseEvent('mouseup', { bubbles: true, clientY: 10 }))
    expect(added).toHaveLength(0)
    fixture.destroy()
  })

  it('emits updateLine when dragging existing line and cleans up preview', () => {
    const fixture = renderComponent(RulerWrapperComponent, {
      ...BASE_INPUTS,
      lines: [{ id: 'l1', orientation: 'h', position: 100, visible: true }]
    })
    const comp = fixture.componentInstance
    const updates: Array<{ id: string; position: number }> = []
    comp.updateLine.subscribe((v) => updates.push(v))

    const lineEl = fixture.nativeElement.querySelector('.line') as HTMLElement
    lineEl.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, clientY: 100 }))
    document.dispatchEvent(new MouseEvent('mousemove', { bubbles: true, clientY: 130 }))
    document.dispatchEvent(new MouseEvent('mouseup', { bubbles: true, clientY: 130 }))

    expect(updates).toEqual([{ id: 'l1', position: 130 }])
    fixture.destroy()
  })

  it('disables line interaction shortly after scale changes', () => {
    const fixture = renderComponent(RulerWrapperComponent, {
      ...BASE_INPUTS,
      lines: [{ id: 'l1', orientation: 'h', position: 100, visible: true }]
    })
    const comp = fixture.componentInstance
    expect(comp.isInScale()).toBe(false)

    fixture.componentRef.setInput('scale', 2)
    fixture.detectChanges()
    expect(comp.isInScale()).toBe(true)

    const lineEl = fixture.nativeElement.querySelector('.line') as HTMLElement
    expect(lineEl.style.pointerEvents).toBe('none')
    fixture.destroy()
  })
})
