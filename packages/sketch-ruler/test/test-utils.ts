import type { Type } from '@angular/core'
import { TestBed, type ComponentFixture } from '@angular/core/testing'

/** 安装 2D Canvas mock（jsdom 无真实 canvas 实现） */
export function installCanvasMock(): void {
  const ctx = {
    canvas: null,
    font: '10px sans-serif',
    fillStyle: '',
    strokeStyle: '',
    lineWidth: 1,
    textAlign: 'left',
    textBaseline: 'alphabetic',
    globalAlpha: 1,
    save() {},
    restore() {},
    clearRect() {},
    fillRect() {},
    strokeRect() {},
    beginPath() {},
    moveTo() {},
    lineTo() {},
    stroke() {},
    fill() {},
    fillText() {},
    drawImage() {},
    setTransform() {},
    transform() {},
    translate() {},
    scale() {},
    rotate() {},
    rect() {},
    clip() {},
    closePath() {},
    setLineDash() {},
    measureText(text: string) {
      return { width: text.length * 6 }
    },
    createLinearGradient() {
      return { addColorStop() {} }
    }
  }
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(
    ctx as unknown as CanvasRenderingContext2D
  )
}

/** 创建组件并写入所有输入，执行两轮变更检测以刷新 effect 与视图 */
export function renderComponent<T>(
  type: Type<T>,
  inputs: Record<string, unknown> = {}
): ComponentFixture<T> {
  const fixture = TestBed.createComponent(type)
  for (const [key, value] of Object.entries(inputs)) {
    fixture.componentRef.setInput(key, value)
  }
  fixture.detectChanges()
  fixture.detectChanges()
  return fixture
}

/** 构造带 movementX / movementY 的 PointerEvent */
export function pointerEvent(
  type: string,
  init: PointerEventInit & { movementX?: number; movementY?: number } = {}
): PointerEvent {
  const event = new PointerEvent(type, { bubbles: true, cancelable: true, ...init })
  if (init.movementX !== undefined) {
    Object.defineProperty(event, 'movementX', { value: init.movementX })
  }
  if (init.movementY !== undefined) {
    Object.defineProperty(event, 'movementY', { value: init.movementY })
  }
  return event
}

/** 冲洗微任务队列 */
export async function flushMicrotasks(): Promise<void> {
  await Promise.resolve()
  await Promise.resolve()
}
