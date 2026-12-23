import { TestBed } from '@angular/core/testing'
import { MinimapComponent } from '../src/components/minimap/minimap.component'
import { installCanvasMock, pointerEvent, renderComponent } from './test-utils'

const BASE_INPUTS = {
  contentWidth: 1000,
  contentHeight: 800,
  viewportX: 0,
  viewportY: 0,
  viewportWidth: 400,
  viewportHeight: 300,
  scale: 1,
  width: 200,
  height: 150
}

describe('MinimapComponent', () => {
  beforeEach(() => {
    installCanvasMock()
    TestBed.configureTestingModule({ imports: [MinimapComponent] })
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('renders container, canvas and viewport mask from MinimapEngine state', () => {
    const fixture = renderComponent(MinimapComponent, BASE_INPUTS)
    const el = fixture.nativeElement as HTMLElement
    const container = el.querySelector('.minimap-container') as HTMLElement
    expect(container.style.width).toBe('200px')
    expect(container.style.height).toBe('150px')

    const canvas = el.querySelector('canvas.minimap-canvas') as HTMLCanvasElement
    expect(canvas.getAttribute('width')).toBe('200')
    expect(canvas.getAttribute('height')).toBe('150')

    const viewport = el.querySelector('.minimap-viewport') as HTMLElement
    // miniScale = min(200/1000, 150/800) = 0.1875; 内容水平居中偏移 6.25
    expect(viewport.style.left).toBe('6.25px')
    expect(viewport.style.top).toBe('0px')
    expect(viewport.style.width).toBe('75px')
    expect(viewport.style.height).toBe('56.25px')
    expect(viewport.style.cursor).toBe('move')
    fixture.destroy()
  })

  it('updates viewport mask when viewportX changes', () => {
    const fixture = renderComponent(MinimapComponent, BASE_INPUTS)
    fixture.componentRef.setInput('viewportX', -200)
    fixture.detectChanges()
    const viewport = fixture.nativeElement.querySelector('.minimap-viewport') as HTMLElement
    expect(viewport.style.left).toBe('43.75px')
    fixture.destroy()
  })

  it('supports custom width / height / bgColor', () => {
    const fixture = renderComponent(MinimapComponent, {
      ...BASE_INPUTS,
      width: 300,
      height: 200,
      bgColor: '#123456'
    })
    const container = fixture.nativeElement.querySelector('.minimap-container') as HTMLElement
    expect(container.style.width).toBe('300px')
    expect(container.style.height).toBe('200px')
    expect(container.style.background).toBe('rgb(18, 52, 86)')
    fixture.destroy()
  })

  it('emits navigate clamped when clicking canvas while content cannot pan', () => {
    const fixture = renderComponent(MinimapComponent, {
      ...BASE_INPUTS,
      contentWidth: 200,
      contentHeight: 200,
      viewportWidth: 400,
      viewportHeight: 300
    })
    const comp = fixture.componentInstance
    const navs: Array<{ x: number; y: number }> = []
    comp.navigate.subscribe((v) => navs.push(v))

    const canvas = fixture.nativeElement.querySelector('canvas.minimap-canvas') as HTMLCanvasElement
    canvas.dispatchEvent(pointerEvent('pointerdown', { pointerId: 1, clientX: 50, clientY: 50 }))
    canvas.dispatchEvent(pointerEvent('pointerup', { pointerId: 1, clientX: 50, clientY: 50 }))

    expect(navs.length).toBe(1)
    expect(navs[0].x).toBeCloseTo(100)
    expect(navs[0].y).toBeCloseTo(50)
    fixture.destroy()
  })

  it('drags viewport, emits dragStart / navigate / dragEnd', () => {
    vi.useFakeTimers()
    const fixture = renderComponent(MinimapComponent, {
      ...BASE_INPUTS,
      contentWidth: 2000,
      contentHeight: 2000,
      viewportWidth: 400,
      viewportHeight: 300
    })
    const comp = fixture.componentInstance
    const navs: Array<{ x: number; y: number }> = []
    const starts: number[] = []
    const ends: number[] = []
    comp.navigate.subscribe((v) => navs.push(v))
    comp.dragStart.subscribe(() => starts.push(1))
    comp.dragEnd.subscribe(() => ends.push(1))

    const viewport = fixture.nativeElement.querySelector('.minimap-viewport') as HTMLElement
    viewport.dispatchEvent(pointerEvent('pointerdown', { pointerId: 2, clientX: 20, clientY: 20 }))
    expect(starts).toEqual([1])

    viewport.dispatchEvent(
      pointerEvent('pointermove', { pointerId: 2, movementX: 10, movementY: 0 })
    )
    viewport.dispatchEvent(pointerEvent('pointerup', { pointerId: 2, clientX: 30, clientY: 20 }))

    expect(navs.length).toBeGreaterThan(0)
    expect(navs[navs.length - 1].x).toBeLessThan(0)
    expect(ends).toHaveLength(0)

    vi.advanceTimersByTime(60)
    expect(ends).toEqual([1])
    fixture.destroy()
  })

  it('navigates when clicking canvas region if panning is possible', () => {
    const fixture = renderComponent(MinimapComponent, {
      ...BASE_INPUTS,
      contentWidth: 2000,
      contentHeight: 2000
    })
    const comp = fixture.componentInstance
    const navs: Array<{ x: number; y: number }> = []
    comp.navigate.subscribe((v) => navs.push(v))

    const canvas = fixture.nativeElement.querySelector('canvas.minimap-canvas') as HTMLCanvasElement
    canvas.dispatchEvent(pointerEvent('pointerdown', { pointerId: 1, clientX: 50, clientY: 50 }))
    canvas.dispatchEvent(pointerEvent('pointerup', { pointerId: 1, clientX: 50, clientY: 50 }))

    // content 可平移 -> 进入拖拽分支，pointerup 也会发出最终 navigate
    expect(navs.length).toBeGreaterThan(0)
    fixture.destroy()
  })
})
