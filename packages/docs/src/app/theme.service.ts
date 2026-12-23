import { Injectable, signal } from '@angular/core'

const STORAGE_KEY = 'theme'

@Injectable({ providedIn: 'root' })
export class ThemeService {
  readonly isDark = signal(false)

  constructor() {
    let saved: string | null = null
    try {
      saved = localStorage.getItem(STORAGE_KEY)
    } catch {
      saved = null
    }
    this.apply(saved === 'dark')
  }

  toggle(): void {
    this.apply(!this.isDark())
  }

  setDark(dark: boolean): void {
    this.apply(dark)
  }

  private apply(dark: boolean): void {
    this.isDark.set(dark)
    if (typeof document !== 'undefined') {
      document.documentElement.className = dark ? 'dark' : 'light'
    }
    try {
      localStorage.setItem(STORAGE_KEY, dark ? 'dark' : 'light')
    } catch {
      // 忽略隐私模式下的存储异常
    }
  }
}
