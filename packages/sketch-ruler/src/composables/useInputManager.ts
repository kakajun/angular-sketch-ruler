import { effect, signal, type Signal } from '@angular/core'
import { InputManager } from '@sketch-ruler/canvas'
import type { InputManagerOptions } from '@sketch-ruler/canvas'
import type { TransformEngine } from '@sketch-ruler/core'
import { resolveValue, type MaybeSignal } from './reactive'

export interface UseInputManagerReturn {
  inputManager: Signal<InputManager | null>
  getCursorClass: () => string
}

function resolveElement(value: unknown): HTMLElement | null {
  if (!value) return null
  if (typeof value === 'object' && 'nativeElement' in (value as object)) {
    return (value as { nativeElement: HTMLElement | null }).nativeElement ?? null
  }
  return value as HTMLElement
}

/**
 * useInputManager - 将 InputManager 绑定到容器元素
 * engine / container 可传 Signal；需在注入上下文中调用以响应式绑定与自动清理
 */
export function useInputManager(
  engine: MaybeSignal<TransformEngine | null>,
  container: MaybeSignal<Element | null | { nativeElement: Element | null }>,
  options?: InputManagerOptions
): UseInputManagerReturn {
  const inputManager = signal<InputManager | null>(null)

  try {
    effect((onCleanup) => {
      const eng = resolveValue(engine)
      const el = resolveElement(resolveValue(container))
      if (!eng || !el) {
        inputManager.set(null)
        return
      }
      const im = new InputManager(eng, options)
      im.bind(el as HTMLElement)
      inputManager.set(im)
      onCleanup(() => {
        im.destroy()
        inputManager.set(null)
      })
    })
  } catch {
    // 非注入上下文调用：由调用方手动管理生命周期
    const eng = resolveValue(engine)
    const el = resolveElement(resolveValue(container))
    if (eng && el) {
      const im = new InputManager(eng, options)
      im.bind(el as HTMLElement)
      inputManager.set(im)
    }
  }

  const getCursorClass = (): string => {
    return inputManager()?.getCursorClass() ?? 'default'
  }

  return {
    inputManager: inputManager.asReadonly(),
    getCursorClass
  }
}
