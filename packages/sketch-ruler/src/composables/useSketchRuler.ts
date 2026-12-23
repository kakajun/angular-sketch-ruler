import { computed, signal } from '@angular/core'
import { useCanvasTransform } from './useCanvasTransform'
import { useGuideLines, lineTypeToGuideLines } from './useGuideLines'
import { splitGuideLines } from '../utils'
import type { LineType, ZoomMode, PaletteType } from '../types'

export { lineTypeToGuideLines }

export interface UseSketchRulerOptions {
  width?: number
  height?: number
  canvasWidth?: number
  canvasHeight?: number
  thick?: number
  scale?: number
  palette?: Partial<PaletteType>
  lines?: LineType
  snapThreshold?: number
  lockLine?: boolean
  minZoom?: number
  maxZoom?: number
  zoomStep?: number
  autoCenter?: boolean
  showRuler?: boolean
  initialOffset?: { x: number; y: number }
  enableAnimation?: boolean
}

/**
 * useSketchRuler - 组合式函数（底层控制）
 * 组合变换引擎、参考线状态与基础缩放控制，返回与 Vue / React 版本对齐的 API
 */
export function useSketchRuler(options: UseSketchRulerOptions = {}) {
  const {
    width = 1400,
    height = 800,
    canvasWidth = 1000,
    canvasHeight = 700,
    thick = 16,
    scale: initialScale = 1,
    palette,
    lines: initialLines = { h: [], v: [] },
    minZoom = 0.1,
    maxZoom = 10,
    zoomStep = 0.25,
    autoCenter = true,
    initialOffset,
    enableAnimation = false
  } = options

  const transform = useCanvasTransform({
    initialScale,
    initialOffset,
    minZoom,
    maxZoom,
    enableAnimation,
    autoCenter,
    canvasSize: { width: canvasWidth, height: canvasHeight },
    viewportSize: { width, height },
    paddingRatio: 0.2
  })

  const zoomMode = signal<ZoomMode>('pointer')

  const { guideLines, addLine, removeLine, updateLine } = useGuideLines(undefined, initialLines)

  const horizontalLines = computed(() => splitGuideLines(guideLines()).h)
  const verticalLines = computed(() => splitGuideLines(guideLines()).v)

  const paletteCpu = computed(() => ({
    bgColor: '#f6f7f9',
    tickColor: '#BABBBC',
    labelColor: '#7D8694',
    guideLineColor: '#51d6a9',
    guideLineLockedColor: '#d4d7dc',
    hoverBg: '#000',
    hoverColor: '#fff',
    borderColor: '#eeeeef',
    shadowColor: '#e9f7fe',
    fontShadowColor: '#106ebe',
    guideLineStyle: 'dashed',
    ...palette
  }))

  const zoomAtCenter = (delta: number): void => {
    transform.zoomBy(delta, width / 2, height / 2)
  }

  const zoomIn = (): void => {
    zoomAtCenter(zoomStep)
  }

  const zoomOut = (): void => {
    zoomAtCenter(-zoomStep)
  }

  const setZoomMode = (mode: ZoomMode): void => {
    zoomMode.set(mode)
  }

  return {
    engine: transform.engine,
    scale: transform.scale,
    offset: transform.offset,
    rectWidth: width,
    rectHeight: height,
    zoomMode: zoomMode.asReadonly(),
    guideLines,
    horizontalLines,
    verticalLines,
    paletteCpu,
    setTransform: transform.setTransform,
    panBy: transform.panBy,
    zoomBy: transform.zoomBy,
    zoomTo: transform.zoomTo,
    zoomIn,
    zoomOut,
    reset: transform.reset,
    setZoomMode,
    addLine,
    removeLine,
    updateLine,
    destroy: transform.destroy
  }
}
