import { computed, type Signal } from '@angular/core'
import {
  computeScaleMarks,
  getTickConfig,
  applyHysteresis,
  type ScaleMark,
  type TickConfig
} from '@sketch-ruler/core'
import { toReadSignal, type MaybeSignal } from './reactive'

export type { ScaleMark, TickConfig }
export { getTickConfig, applyHysteresis }

export interface RulerScaleResult {
  marks: Signal<ScaleMark[]>
  currentConfig: Signal<TickConfig>
}

/**
 * useRulerScale - 标尺刻度计算组合函数
 * 参数既可传普通值，也可传 Angular Signal 以响应变化
 */
export function useRulerScale(
  scale: MaybeSignal<number>,
  offset: MaybeSignal<number>,
  viewportSize: MaybeSignal<number>,
  thick: MaybeSignal<number>,
  canvasSize?: MaybeSignal<number | undefined>,
  showMinorTicks?: MaybeSignal<boolean | undefined>
): RulerScaleResult {
  const scaleSig = toReadSignal(scale)
  const offsetSig = toReadSignal(offset)
  const viewportSig = toReadSignal(viewportSize)
  const thickSig = toReadSignal(thick)
  const canvasSizeSig = canvasSize === undefined ? undefined : toReadSignal(canvasSize)
  const minorSig = showMinorTicks === undefined ? undefined : toReadSignal(showMinorTicks)

  const marks = computed<ScaleMark[]>(() => {
    return computeScaleMarks({
      scale: scaleSig(),
      offset: offsetSig(),
      viewportSize: viewportSig(),
      thick: thickSig(),
      canvasSize: canvasSizeSig?.(),
      showMinorTicks: minorSig?.()
    })
  })

  const currentConfig = computed<TickConfig>(() => getTickConfig(scaleSig()))

  return { marks, currentConfig }
}
