import { computed, effect, isSignal, signal, untracked, type Signal } from '@angular/core'
import type { GuideLine } from '@sketch-ruler/core'
import { importLines, exportLines, generateLineId } from '@sketch-ruler/core'
import type { LineType } from '../types'
import { mergeGuideLines } from '../utils'
import { toReadSignal, type MaybeSignal } from './reactive'

// 导出别名保持对外 API 不变
export { importLines as lineTypeToGuideLines, exportLines as guideLinesToLineType }

export interface GuideLineCallbacks {
  onLineCreate?: (line: GuideLine) => void
  onLineDelete?: (line: GuideLine) => void
  onLineMove?: (line: GuideLine, from: number, to: number) => void
}

export interface UseGuideLinesReturn {
  guideLines: Signal<GuideLine[]>
  addLine: (line: Omit<GuideLine, 'id'>) => GuideLine
  removeLine: (id: string) => void
  updateLine: (id: string, position: number) => void
}

/**
 * useGuideLines - 参考线状态管理组合函数
 * externalGuideLines / externalLines 可传 Signal 以响应外部变化
 */
export function useGuideLines(
  externalGuideLines?: MaybeSignal<GuideLine[]>,
  externalLines?: MaybeSignal<LineType>,
  onGuideLineChange?: (lines: GuideLine[]) => void,
  handleLine?: (props: LineType) => void,
  callbacks?: GuideLineCallbacks
): UseGuideLinesReturn {
  const externalGuideLinesSig =
    externalGuideLines === undefined ? undefined : toReadSignal(externalGuideLines)
  const externalLinesSig = externalLines === undefined ? undefined : toReadSignal(externalLines)
  const isControlled = externalGuideLinesSig !== undefined

  const initialLines: GuideLine[] = externalGuideLinesSig
    ? externalGuideLinesSig()
    : externalLinesSig
      ? importLines(externalLinesSig())
      : []
  const derived = signal<GuideLine[]>(initialLines)

  if (!isControlled && externalLinesSig && isSignal(externalLines)) {
    const extLines = externalLinesSig
    try {
      effect(() => {
        const incoming = extLines()
        const current = untracked(() => derived())
        derived.set(mergeGuideLines(current, incoming))
      })
    } catch {
      // 非注入上下文调用时不自动响应外部 lines 变化
    }
  }

  const guideLines = computed<GuideLine[]>(() => {
    if (externalGuideLinesSig) return externalGuideLinesSig()
    return derived()
  })

  const notify = (next: GuideLine[]): void => {
    onGuideLineChange?.(next)
    handleLine?.(exportLines(next))
  }

  const addLine = (line: Omit<GuideLine, 'id'>): GuideLine => {
    const newLine: GuideLine = { ...line, id: generateLineId() }
    const next = [...guideLines(), newLine]
    if (!isControlled) derived.set(next)
    notify(next)
    callbacks?.onLineCreate?.(newLine)
    return newLine
  }

  const removeLine = (id: string): void => {
    const line = guideLines().find((l) => l.id === id)
    const next = guideLines().filter((l) => l.id !== id)
    if (!isControlled) derived.set(next)
    notify(next)
    if (line) callbacks?.onLineDelete?.(line)
  }

  const updateLine = (id: string, position: number): void => {
    const line = guideLines().find((l) => l.id === id)
    const next = guideLines().map((l) => (l.id === id ? { ...l, position } : l))
    if (!isControlled) derived.set(next)
    notify(next)
    if (line) {
      callbacks?.onLineMove?.(line, line.position, position)
    }
  }

  return {
    guideLines,
    addLine,
    removeLine,
    updateLine
  }
}
