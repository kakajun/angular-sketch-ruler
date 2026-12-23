import { DestroyRef, inject, signal, type Signal } from '@angular/core'
import {
  TransformEngine,
  fitRect,
  type TransformState,
  type TransformEngineOptions
} from '@sketch-ruler/core'

export interface CanvasTransformOptions {
  initialScale?: number
  initialOffset?: { x: number; y: number }
  minZoom?: number
  maxZoom?: number
  enableAnimation?: boolean
  animationMode?: TransformEngineOptions['animationMode']
  dampingRatio?: number
  naturalFrequency?: number
  timeConstant?: number
  autoCenter?: boolean
  canvasSize?: { width: number; height: number }
  viewportSize?: { width: number; height: number }
  paddingRatio?: number
}

export interface UseCanvasTransformReturn {
  scale: Signal<number>
  offset: Signal<{ x: number; y: number }>
  engine: TransformEngine
  setTransform: (t: Partial<TransformState>) => void
  panBy: (dx: number, dy: number) => void
  zoomBy: (dScale: number, originX: number, originY: number) => void
  zoomTo: (scale: number, originX: number, originY: number) => void
  toWorldPoint: (screenX: number, screenY: number) => { x: number; y: number }
  toScreenPoint: (worldX: number, worldY: number) => { x: number; y: number }
  reset: () => void
  /** 手动销毁引擎（非注入上下文调用时使用） */
  destroy: () => void
}

/** 计算 autoCenter 下的适配变换，尺寸无效时返回 null */
function computeFitTransform(
  canvasSize: { width: number; height: number } | undefined,
  viewportSize: { width: number; height: number } | undefined,
  paddingRatio: number
): { scale: number; x: number; y: number } | null {
  if (!canvasSize || !viewportSize) return null
  const cw = Number(canvasSize.width)
  const ch = Number(canvasSize.height)
  const vw = Number(viewportSize.width)
  const vh = Number(viewportSize.height)
  if (!(cw > 0 && ch > 0 && vw > 0 && vh > 0)) return null
  return fitRect(
    { x: 0, y: 0, width: cw, height: ch },
    { x: 0, y: 0, width: vw, height: vh },
    'contain',
    paddingRatio
  )
}

function tryInjectDestroyRef(): DestroyRef | null {
  try {
    return inject(DestroyRef)
  } catch {
    return null
  }
}

/**
 * useCanvasTransform - 画布变换组合函数（Angular 信号版本）
 * 将 TransformEngine 封装为 Angular 信号，生命周期结束自动销毁
 */
export function useCanvasTransform(options: CanvasTransformOptions = {}): UseCanvasTransformReturn {
  const {
    initialScale = 1,
    initialOffset = { x: 0, y: 0 },
    minZoom = 0.1,
    maxZoom = 10,
    enableAnimation = false,
    animationMode,
    dampingRatio,
    naturalFrequency,
    timeConstant,
    autoCenter = false,
    canvasSize,
    viewportSize,
    paddingRatio = 0.2
  } = options

  let startScale = initialScale
  let startOffset = { x: initialOffset.x, y: initialOffset.y }

  if (autoCenter) {
    const fit = computeFitTransform(canvasSize, viewportSize, paddingRatio)
    if (fit) {
      startScale = Number.isFinite(fit.scale) ? fit.scale : initialScale
      startOffset = {
        x: Number.isFinite(fit.x) ? fit.x : initialOffset.x,
        y: Number.isFinite(fit.y) ? fit.y : initialOffset.y
      }
    }
  }

  const scale = signal(startScale)
  const offset = signal({ x: startOffset.x, y: startOffset.y })
  const engine = new TransformEngine(
    { x: startOffset.x, y: startOffset.y, scale: startScale },
    {
      minZoom,
      maxZoom,
      enableAnimation,
      animationMode,
      dampingRatio,
      naturalFrequency,
      timeConstant
    }
  )

  const unsubscribe = engine.onUpdate((state) => {
    scale.set(state.scale)
    offset.set({ x: state.x, y: state.y })
  })

  let destroyed = false
  const destroy = (): void => {
    if (destroyed) return
    destroyed = true
    unsubscribe()
    engine.destroy()
  }

  const destroyRef = tryInjectDestroyRef()
  if (destroyRef) {
    destroyRef.onDestroy(destroy)
  }

  const setTransform = (t: Partial<TransformState>): void => {
    engine.setTransform(t)
  }

  const panBy = (dx: number, dy: number): void => {
    engine.panBy(dx, dy)
  }

  const zoomBy = (dScale: number, originX: number, originY: number): void => {
    engine.zoomBy(dScale, originX, originY)
  }

  const zoomTo = (targetScale: number, originX: number, originY: number): void => {
    engine.zoomTo(targetScale, originX, originY)
  }

  const toWorldPoint = (screenX: number, screenY: number): { x: number; y: number } => {
    return engine.toWorldPoint(screenX, screenY)
  }

  const toScreenPoint = (worldX: number, worldY: number): { x: number; y: number } => {
    return engine.toScreenPoint(worldX, worldY)
  }

  const reset = (): void => {
    engine.setTransform({ scale: startScale, x: startOffset.x, y: startOffset.y })
  }

  return {
    scale: scale.asReadonly(),
    offset: offset.asReadonly(),
    engine,
    setTransform,
    panBy,
    zoomBy,
    zoomTo,
    toWorldPoint,
    toScreenPoint,
    reset,
    destroy
  }
}
