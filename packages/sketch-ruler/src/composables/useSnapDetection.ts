import { computed, type Signal } from '@angular/core'
import { SnapEngine, type GuideLine, type SnapResult, type SnapRule } from '@sketch-ruler/core'
import { resolveValue, toReadSignal, type MaybeSignal } from './reactive'

export type { SnapResult, SnapRule, SnapTarget } from '@sketch-ruler/core'

export interface SnapOptions {
  threshold?: number
  strength?: number
}

export interface UseSnapDetectionReturn {
  detect: (screenPos: number, direction: 'h' | 'v') => SnapResult | null
  engine: Signal<SnapEngine>
}

/**
 * useSnapDetection - 参考线吸附检测组合函数
 * scale / offset / guideLines 可传 Signal
 */
export function useSnapDetection(
  scale: MaybeSignal<number>,
  offset: MaybeSignal<{ x: number; y: number }>,
  guideLines: MaybeSignal<GuideLine[]>,
  options: SnapOptions = {}
): UseSnapDetectionReturn {
  const scaleSig = toReadSignal(scale)
  const offsetSig = toReadSignal(offset)
  const linesSig = toReadSignal(guideLines)
  const { threshold = 5, strength = 0.5 } = options

  const engine = computed(() => {
    const lines = linesSig()
    const guideLineTargets = lines.filter((l) => l.visible !== false).map((l) => l.position)
    return new SnapEngine({
      threshold,
      scale: scaleSig(),
      strength,
      guideLineTargets,
      lines
    })
  })

  const detect = (screenPos: number, direction: 'h' | 'v'): SnapResult | null => {
    const s = scaleSig()
    if (s <= 0) return null
    const offsetVal = direction === 'h' ? offsetSig().y : offsetSig().x
    const worldPos = (screenPos - offsetVal) / s
    return engine().snap(worldPos, direction)
  }

  return { detect, engine }
}

export interface RulerSnapOptions {
  threshold: MaybeSignal<number>
  scale: MaybeSignal<number>
  tickTargets?: MaybeSignal<number[]>
  guideLineTargets?: MaybeSignal<number[]>
  customTargets?: MaybeSignal<number[]>
  strength?: MaybeSignal<number>
  gridSize?: MaybeSignal<number>
  enableEquidistant?: MaybeSignal<boolean>
  customRules?: MaybeSignal<SnapRule[]>
  lines?: MaybeSignal<GuideLine[]>
  viewportSize?: MaybeSignal<{ width: number; height: number }>
}

/**
 * useRulerSnap - 智能吸附引擎（刻度 / 参考线 / 自定义目标 / 网格 / 等距分布 / 自定义规则）
 */
export function useRulerSnap(options: RulerSnapOptions) {
  const snap = (position: number, direction: 'h' | 'v'): SnapResult | null => {
    const s = resolveValue(options.scale)
    if (s <= 0) return null
    return new SnapEngine({
      threshold: resolveValue(options.threshold),
      scale: s,
      tickTargets: options.tickTargets ? resolveValue(options.tickTargets) : undefined,
      guideLineTargets: options.guideLineTargets
        ? resolveValue(options.guideLineTargets)
        : undefined,
      customTargets: options.customTargets ? resolveValue(options.customTargets) : undefined,
      strength: options.strength ? resolveValue(options.strength) : undefined,
      gridSize: options.gridSize ? resolveValue(options.gridSize) : undefined,
      enableEquidistant: options.enableEquidistant
        ? resolveValue(options.enableEquidistant)
        : undefined,
      customRules: options.customRules ? resolveValue(options.customRules) : undefined,
      lines: options.lines ? resolveValue(options.lines) : undefined,
      viewportSize: options.viewportSize ? resolveValue(options.viewportSize) : undefined
    }).snap(position, direction)
  }

  return { snap }
}
