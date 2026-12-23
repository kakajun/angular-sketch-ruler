import {
  Component,
  DestroyRef,
  ElementRef,
  HostListener,
  computed,
  inject,
  signal,
  viewChild
} from '@angular/core'
import { DomSanitizer, type SafeHtml } from '@angular/platform-browser'
import { NavigationEnd, Router, RouterLink, RouterOutlet } from '@angular/router'
import { ThemeService } from './theme.service'

type RoutePath = 'basic' | 'comprehensive' | 'self-handle' | 'multi-instance'
type Lang = 'zh' | 'en'

interface NavItem {
  path: RoutePath
  zh: string
  en: string
}

const NAV_ITEMS: NavItem[] = [
  { path: 'basic', zh: '基础示例', en: 'Basic Example' },
  { path: 'comprehensive', zh: '综合', en: 'comprehensive' },
  { path: 'self-handle', zh: '自定义按键', en: 'customizeButtons' },
  { path: 'multi-instance', zh: '多实例', en: 'Multi Instance' }
]

const SOURCE_FILES: Record<RoutePath, string> = {
  basic: 'basic.component.ts',
  comprehensive: 'comprehensive.component.ts',
  'self-handle': 'self-handle.component.ts',
  'multi-instance': 'multi-instance.component.ts'
}

const I18N: Record<Lang, { code: string; copy: string; copied: string; copyFail: string }> = {
  zh: { code: '代码', copy: '复制', copied: '复制成功', copyFail: '复制失败' },
  en: { code: 'Code', copy: 'Copy', copied: 'Copied', copyFail: 'Copy failed' }
}

const KEYWORDS = [
  'import',
  'export',
  'from',
  'const',
  'let',
  'var',
  'function',
  'return',
  'class',
  'extends',
  'implements',
  'interface',
  'type',
  'new',
  'if',
  'else',
  'for',
  'of',
  'in',
  'while',
  'switch',
  'case',
  'break',
  'continue',
  'try',
  'catch',
  'finally',
  'throw',
  'async',
  'await',
  'readonly',
  'private',
  'public',
  'protected',
  'true',
  'false',
  'null',
  'undefined',
  'void',
  'this',
  'as',
  'default',
  'static',
  'enum',
  'declare',
  'module',
  'constructor'
]

function escapeHtml(text: string): string {
  return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
}

function highlightTemplateLiteral(text: string): string {
  return escapeHtml(text)
    .replace(/(&lt;\/?)([A-Za-z][\w-]*)/g, '$1<span class="tok-tag">$2</span>')
    .replace(/(\{\{)([\s\S]*?)(\}\})/g, '<span class="tok-interp">$1$2$3</span>')
}

function highlightCode(code: string): string {
  const tokenRe = new RegExp(
    `(\\/\\/[^\\n]*|\\/\\*[\\s\\S]*?\\*\\/)|(\`(?:\\\\[\\s\\S]|[^\\\\\`])*\`|'(?:\\\\.|[^'\\\\\\n])*'|"(?:\\\\.|[^"\\\\\\n])*")|(@[A-Za-z_$][\\w$]*)|(\\b(?:${KEYWORDS.join('|')})\\b)|(\\b\\d+(?:\\.\\d+)?\\b)`,
    'g'
  )

  let result = ''
  let lastIndex = 0
  for (const match of code.matchAll(tokenRe)) {
    const index = match.index ?? 0
    result += escapeHtml(code.slice(lastIndex, index))
    const [text, comment, stringLiteral, decorator, keyword, num] = match
    if (comment) {
      result += `<span class="tok-comment">${escapeHtml(comment)}</span>`
    } else if (stringLiteral) {
      const isTemplate = stringLiteral.startsWith('`')
      result += `<span class="tok-string">${isTemplate ? highlightTemplateLiteral(stringLiteral) : escapeHtml(stringLiteral)}</span>`
    } else if (decorator) {
      result += `<span class="tok-decorator">${escapeHtml(decorator)}</span>`
    } else if (keyword) {
      result += `<span class="tok-keyword">${escapeHtml(keyword)}</span>`
    } else if (num) {
      result += `<span class="tok-number">${escapeHtml(num)}</span>`
    } else {
      result += escapeHtml(text)
    }
    lastIndex = index + text.length
  }
  result += escapeHtml(code.slice(lastIndex))
  return result
}

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [RouterOutlet, RouterLink],
  templateUrl: './app.component.html',
  styleUrl: './app.component.css'
})
export class AppComponent {
  readonly theme = inject(ThemeService)
  private readonly router = inject(Router)
  private readonly destroyRef = inject(DestroyRef)
  private readonly sanitizer = inject(DomSanitizer)

  readonly navItems = NAV_ITEMS
  readonly lang = signal<Lang>('zh')
  readonly langOpen = signal(false)
  readonly currentPath = signal('')
  readonly showCode = signal(false)
  readonly codeHtml = signal<SafeHtml | null>(null)
  readonly message = signal<string | null>(null)

  private rawCode = ''
  private messageTimer: ReturnType<typeof setTimeout> | null = null

  private readonly langWrapRef = viewChild<ElementRef<HTMLElement>>('langWrap')

  readonly t = computed(() => I18N[this.lang()])
  readonly currentLan = computed(() => (this.lang() === 'en' ? 'English' : '中文'))

  constructor() {
    this.updatePath(this.router.url)
    const sub = this.router.events.subscribe((event) => {
      if (event instanceof NavigationEnd) {
        this.updatePath(event.urlAfterRedirects)
        if (this.showCode()) {
          void this.loadCode()
        }
      }
    })
    this.destroyRef.onDestroy(() => {
      sub.unsubscribe()
      if (this.messageTimer) clearTimeout(this.messageTimer)
    })
  }

  @HostListener('document:click', ['$event'])
  onDocumentClick(event: MouseEvent): void {
    if (!this.langOpen()) return
    const wrap = this.langWrapRef()?.nativeElement
    const target = event.target as Node | null
    if (wrap && target && wrap.contains(target)) return
    this.langOpen.set(false)
  }

  labelOf(item: NavItem): string {
    return this.lang() === 'en' ? item.en : item.zh
  }

  isActive(item: NavItem): boolean {
    const path = this.currentPath() || '/comprehensive'
    return path === `/${item.path}` || (path === '/' && item.path === 'comprehensive')
  }

  toggleTheme(event: Event): void {
    event.preventDefault()
    this.theme.toggle()
  }

  toggleLangMenu(event: Event): void {
    event.preventDefault()
    this.langOpen.update((v) => !v)
  }

  selectLang(lang: Lang): void {
    this.lang.set(lang)
    this.langOpen.set(false)
  }

  async openCode(event: Event): Promise<void> {
    event.preventDefault()
    this.showCode.set(true)
    await this.loadCode()
  }

  closeCode(): void {
    this.showCode.set(false)
  }

  async copyCode(): Promise<void> {
    try {
      await navigator.clipboard.writeText(this.rawCode)
      this.showMessage(this.t().copied)
    } catch {
      this.showMessage(this.t().copyFail)
    }
  }

  private updatePath(url: string): void {
    const path = url.split('?')[0].split('#')[0]
    this.currentPath.set(path === '/' ? '/comprehensive' : path)
  }

  private get currentRoute(): RoutePath | null {
    const name = this.currentPath().replace(/^\//, '') as RoutePath
    return name in SOURCE_FILES ? name : null
  }

  private async loadCode(): Promise<void> {
    const route = this.currentRoute
    if (!route) {
      this.rawCode = ''
      this.codeHtml.set(this.sanitizer.bypassSecurityTrustHtml(''))
      return
    }
    try {
      const url = new URL(`examples-src/${SOURCE_FILES[route]}`, document.baseURI).href
      const response = await fetch(url)
      if (!response.ok) throw new Error(`HTTP ${response.status}`)
      const text = await response.text()
      this.rawCode = text
      this.codeHtml.set(this.sanitizer.bypassSecurityTrustHtml(highlightCode(text)))
    } catch {
      this.rawCode = ''
      this.codeHtml.set(
        this.sanitizer.bypassSecurityTrustHtml(
          '<span class="tok-comment">// 源码加载失败，请确认已执行 docs 的同步脚本</span>'
        )
      )
    }
  }

  private showMessage(text: string): void {
    this.message.set(text)
    if (this.messageTimer) clearTimeout(this.messageTimer)
    this.messageTimer = setTimeout(() => this.message.set(null), 1800)
  }
}
