import { isSignal, signal, type Signal } from '@angular/core'

export type MaybeSignal<T> = T | Signal<T>

/** 读取普通值或信号值（非响应式上下文使用） */
export function resolveValue<T>(value: MaybeSignal<T>): T {
  return isSignal(value) ? (value as Signal<T>)() : (value as T)
}

/** 将普通值包装为只读信号（信号原样返回） */
export function toReadSignal<T>(value: MaybeSignal<T>): Signal<T> {
  if (isSignal(value)) return value as Signal<T>
  return signal<T>(value as T).asReadonly()
}
