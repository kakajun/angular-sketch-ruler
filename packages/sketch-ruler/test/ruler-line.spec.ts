import { TestBed } from '@angular/core/testing'
import { RulerLineComponent } from '../src/components/ruler-line/ruler-line.component'
import type { FinalPaletteType } from '../src/types'
import { installCanvasMock, renderComponent } from './test-utils'

const PALETTE: FinalPaletteType = {
  bgColor: '#f6f7f9',
  tickColor: '#BABBBC',
  labelColor: '#7D8694',
  guideLineColor: '#51d6a9',
  guideLineLockedColor: '#d4d7dc',
  hoverBg: 'transparent',
  hoverColor: '#112233',
  borderColor: '#eeeeef',
  shadowColor: '#e9f7fe',
  fontShadowColor: '#106ebe',
  guideLineStyle: 'solid'
}

const BASE_INPUTS = {
  line: { id: 'l1', orientation: 'h', position: 100.4, visible: true },
  scale: 1,
  offset: 0,
  palette: PALETTE,
  vertical: false,
  canvasWidth: 500,
  canvasHeight: 400,
  width: 800,
  height: 600,
  thick: 20,
  lockLine: false,
  deleteLabel: '放开删除',
  isInScale: false
}

describe('RulerLineComponent', () => {
  beforeEach(() => {
    installCanvasMock()
    TestBed.configureTestingModule({ imports: [RulerLineComponent] })
  })

  it('renders horizontal line style and rounded label', () => {
    const fixture = renderComponent(RulerLineComponent, BASE_INPUTS)
    const el = fixture.nativeElement as HTMLElement
    const line = el.querySelector('.line') as HTMLElement
    expect(line.style.top).toBe('100.4px')
    expect(line.style.width).toBe('800px')
    expect(line.style.height).toBe('1px')
    expect(line.style.borderBottom).toContain('1px solid rgb(81, 214, 169)')
    expect(line.style.cursor).toBe('ns-resize')

    const label = line.querySelector('.line-label') as HTMLElement
    expect(label.textContent).toBe('100')
    expect(label.style.color).toBe('rgb(17, 34, 51)')
    fixture.destroy()
  })

  it('renders vertical line style with offset applied', () => {
    const fixture = renderComponent(RulerLineComponent, {
      ...BASE_INPUTS,
      vertical: true,
      scale: 2,
      offset: 10,
      line: { id: 'l2', orientation: 'v', position: 50, visible: true }
    })
    const line = fixture.nativeElement.querySelector('.line') as HTMLElement
    expect(line.style.left).toBe('110px')
    expect(line.style.height).toBe('600px')
    expect(line.style.borderLeft).toContain('1px solid rgb(81, 214, 169)')
    expect(line.style.cursor).toBe('ew-resize')
    fixture.destroy()
  })

  it('hides label and disables pointer events for locked line', () => {
    const fixture = renderComponent(RulerLineComponent, {
      ...BASE_INPUTS,
      line: { id: 'l1', orientation: 'h', position: 100, visible: true, locked: true }
    })
    const line = fixture.nativeElement.querySelector('.line') as HTMLElement
    expect(line.querySelector('.line-label')).toBeNull()
    expect(line.style.cursor).toBe('default')
    expect(line.style.pointerEvents).toBe('none')
    fixture.destroy()
  })

  it('disables pointer events when isInScale is true', () => {
    const fixture = renderComponent(RulerLineComponent, { ...BASE_INPUTS, isInScale: true })
    const line = fixture.nativeElement.querySelector('.line') as HTMLElement
    expect(line.style.pointerEvents).toBe('none')
    fixture.destroy()
  })

  it('drag emits snapped update positions', () => {
    const fixture = renderComponent(RulerLineComponent, BASE_INPUTS)
    const comp = fixture.componentInstance
    const updates: Array<{ id: string; position: number }> = []
    comp.update.subscribe((v) => updates.push(v))

    const line = fixture.nativeElement.querySelector('.line') as HTMLElement
    line.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, clientY: 100 }))
    document.dispatchEvent(new MouseEvent('mousemove', { bubbles: true, clientY: 150 }))
    document.dispatchEvent(new MouseEvent('mouseup', { bubbles: true, clientY: 150 }))

    expect(updates).toEqual([{ id: 'l1', position: 150 }])
    fixture.destroy()
  })

  it('shows delete label and emits delete when dragged out of canvas', () => {
    const fixture = renderComponent(RulerLineComponent, {
      ...BASE_INPUTS,
      canvasHeight: 300
    })
    const comp = fixture.componentInstance
    const deletes: string[] = []
    const updates: Array<{ id: string; position: number }> = []
    comp.delete.subscribe((id) => deletes.push(id))
    comp.update.subscribe((v) => updates.push(v))

    const line = fixture.nativeElement.querySelector('.line') as HTMLElement
    line.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, clientY: 100 }))
    document.dispatchEvent(new MouseEvent('mousemove', { bubbles: true, clientY: 600 }))
    fixture.detectChanges()

    expect(fixture.nativeElement.querySelector('.line-label')?.textContent).toBe('放开删除')
    expect(updates[updates.length - 1].position).toBe(600)

    document.dispatchEvent(new MouseEvent('mouseup', { bubbles: true, clientY: 600 }))
    expect(deletes).toEqual(['l1'])
    fixture.destroy()
  })

  it('does not start dragging when lockLine is true', () => {
    const fixture = renderComponent(RulerLineComponent, { ...BASE_INPUTS, lockLine: true })
    const comp = fixture.componentInstance
    const updates: unknown[] = []
    comp.update.subscribe((v) => updates.push(v))

    const line = fixture.nativeElement.querySelector('.line') as HTMLElement
    expect(line.style.cursor).toBe('default')
    line.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, clientY: 100 }))
    document.dispatchEvent(new MouseEvent('mousemove', { bubbles: true, clientY: 150 }))
    document.dispatchEvent(new MouseEvent('mouseup', { bubbles: true, clientY: 150 }))
    expect(updates).toHaveLength(0)
    fixture.destroy()
  })
})
