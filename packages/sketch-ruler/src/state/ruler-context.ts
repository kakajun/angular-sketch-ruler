import { InjectionToken } from '@angular/core'
import type { SketchRulerContext } from '../types'

/**
 * 标尺上下文注入令牌
 * 在 <sketch-rule> 的内容投影（含 toolbar 插槽）中可通过 inject(RULER_CONTEXT) 获取响应式状态，
 * 等效于 Vue 版本的 provide/inject RulerContext。
 */
export const RULER_CONTEXT = new InjectionToken<SketchRulerContext>('SketchRulerContext')
