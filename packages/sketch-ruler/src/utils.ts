import { getTickConfig, generateLineId, type GuideLine, type LineType } from '@sketch-ruler/core'
import type { StyleMap } from './types'

/** 吸附到最近主刻度（基于当前缩放级别的刻度间隔，不依赖可见刻度数组） */
export function snapToTick(worldPos: number, scale: number): number {
  const snapThreshold = 10 / scale
  const interval = getTickConfig(scale).interval
  const gridPos = Math.round(worldPos / interval) * interval
  return Math.abs(worldPos - gridPos) < snapThreshold ? gridPos : worldPos
}

/** 是否越出画布范围 */
export function isOutOfCanvas(pos: number, limit: number): boolean {
  return pos < 0 || pos > limit
}

/** 屏幕坐标是否落在标尺区域（参考线拖回标尺应删除） */
export function isOverRuler(screenPos: number, thick: number): boolean {
  return screenPos <= thick
}

/** 世界坐标是否处于删除区域（越出画布或拖回标尺） */
export function isDeletePosition(
  worldPos: number,
  scale: number,
  offset: number,
  limit: number,
  thick: number
): boolean {
  return isOutOfCanvas(worldPos, limit) || isOverRuler(worldPos * scale + offset, thick)
}

/** 生成参考线/预览线按方向定位的样式 */
export function axisLineStyle(
  pos: number,
  vertical: boolean,
  crossSize: string,
  border: string,
  extra: StyleMap = {}
): StyleMap {
  return vertical
    ? { left: `${pos}px`, top: 0, height: crossSize, width: '1px', borderLeft: border, ...extra }
    : { top: `${pos}px`, left: 0, width: crossSize, height: '1px', borderBottom: border, ...extra }
}

/** 拆分可见的水平 / 垂直参考线 */
export function splitGuideLines(guideLines: GuideLine[]): { h: GuideLine[]; v: GuideLine[] } {
  return {
    h: guideLines.filter((l) => l.orientation === 'h' && l.visible !== false),
    v: guideLines.filter((l) => l.orientation === 'v' && l.visible !== false)
  }
}

/**
 * 将外部 lineType（h/v 数值数组）合并到现有参考线列表。
 * 按 position 匹配复用旧线，保证 id / locked / visible 身份稳定：
 * 若按索引复用，删除首条或中间参考线后，剩余线会继承被删线的 id，插件 onLineMove 的 id 也会错。
 */
export function mergeGuideLines(existing: GuideLine[], newLines: LineType): GuideLine[] {
  const updated: GuideLine[] = []
  const used = new Set<string>()

  const takeExisting = (orientation: 'h' | 'v', pos: number): GuideLine | null => {
    let matched: GuideLine | null = null
    for (const line of existing) {
      if (line.orientation !== orientation || used.has(line.id)) continue
      if (line.position === pos) return line
      if (matched === null && Math.abs(line.position - pos) < 0.5) matched = line
    }
    return matched
  }

  const append = (orientation: 'h' | 'v', positions: number[]): void => {
    for (const pos of positions) {
      const matched = takeExisting(orientation, pos)
      if (matched) {
        used.add(matched.id)
        updated.push({ ...matched, position: pos })
      } else {
        updated.push({
          id: generateLineId(),
          orientation,
          position: pos,
          visible: true,
          locked: false
        })
      }
    }
  }

  append('h', newLines.h)
  append('v', newLines.v)
  return updated
}
