// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 首屏偏好快照完整性测试(竞品对标 Cursor moltenBootPrefs/moltenBootThemes
 * preload.cjs:1127 —— 主进程一次性注入全部 boot 偏好,渲染期同步可读、零闪烁)。
 *
 * 回归缺口:bootstrap IIFE 里 AI 面板宽度分支的 `return` 会提前退出,
 * 使后续主题初始化被跳过;存过合法面板宽度的 Tauri 用户首屏主题失效(闪白)。
 * 本测试直接抽取 layout.tsx 的真实 inline script 在 jsdom 执行,不对实现做替身。
 */
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { rnGeometry } from '@ihui/design-tokens'

function extractBootScript(): string {
  const src = readFileSync(resolve(process.cwd(), 'app/layout.tsx'), 'utf8')
  const m = src.match(/__html: `((?:\\.|[^`\\])*)`/)
  const raw = m?.[1]
  if (!raw) throw new Error('bootstrap script not found in layout.tsx')
  return raw
    .replace(/\$\{rnGeometry\.drawerWidth\}/g, String(rnGeometry.drawerWidth))
    .replace(/\$\{rnGeometry\.sidebarMinWidth\}/g, String(rnGeometry.sidebarMinWidth))
    .replace(/\$\{rnGeometry\.sidebarMaxWidth\}/g, String(rnGeometry.sidebarMaxWidth))
    .replace(/\$\{rnGeometry\.sidebarCollapsedWidth\}/g, String(rnGeometry.sidebarCollapsedWidth))
}

function runBoot(
  opts: {
    panelWidth?: number
    panelVersion?: number
    theme?: string
    tauri?: boolean
    sidebarCollapsed?: boolean
    sidebarWidth?: number | string
    /** 2026-12-27:模拟服务端可见的折叠 cookie(与 localStorage 同键同名)。 */
    cookieCollapsed?: boolean
    /** 2026-12-30:模拟窄视口(<1024)的 matchMedia 结果。 */
    narrow?: boolean
  } = {},
): void {
  window.localStorage.clear()
  Object.defineProperty(window, 'matchMedia', {
    configurable: true,
    writable: true,
    value:
      opts.narrow === undefined
        ? undefined
        : vi.fn((query: string) => ({
            matches: opts.narrow,
            media: query,
            addEventListener() {},
            removeEventListener() {},
          })),
  })
  document.cookie = 'sidebar-collapsed=; path=/; max-age=0'
  delete (window as unknown as Record<string, unknown>).__TAURI_INTERNALS__
  delete (window as unknown as Record<string, unknown>).__TAURI__
  document.documentElement.className = ''
  document.documentElement.style.colorScheme = ''
  document.documentElement.removeAttribute('data-sidebar-prehydrate-collapsed')
  for (const k of ['--ai-panel-width', '--ai-panel-occupy', '--sidebar-width']) {
    document.documentElement.style.removeProperty(k)
  }
  if (opts.panelWidth !== undefined) {
    window.localStorage.setItem(
      'ihui-ai-panel',
      JSON.stringify({ state: { width: opts.panelWidth }, version: opts.panelVersion ?? 7 }),
    )
  }
  if (opts.theme !== undefined) window.localStorage.setItem('theme', opts.theme)
  if (opts.sidebarCollapsed !== undefined) {
    window.localStorage.setItem('sidebar-collapsed', String(opts.sidebarCollapsed))
  }
  if (opts.cookieCollapsed !== undefined) {
    document.cookie = `sidebar-collapsed=${opts.cookieCollapsed}; path=/`
  }
  if (opts.sidebarWidth !== undefined) {
    window.localStorage.setItem('sidebar-width', String(opts.sidebarWidth))
  }
  if (opts.tauri) (window as unknown as Record<string, unknown>).__TAURI_INTERNALS__ = {}

  new Function(extractBootScript())()
}

describe('首屏 boot 偏好快照完整性', () => {
  beforeEach(() => runBoot())
  afterEach(() => runBoot())

  it('存过合法 AI 面板宽度的 Tauri 用户:首屏主题仍初始化(不被 return 跳过)', () => {
    runBoot({ panelWidth: 600, tauri: true })
    expect(document.documentElement.classList.contains('dark')).toBe(true)
    expect(document.documentElement.style.colorScheme).toBe('dark')
  })

  it('存过合法 AI 面板宽度:面板宽度仍正确应用,不被主题修复破坏', () => {
    runBoot({ panelWidth: 600, tauri: true })
    expect(document.documentElement.style.getPropertyValue('--ai-panel-width')).toBe('600px')
    expect(document.documentElement.style.getPropertyValue('--ai-panel-occupy')).toBe('606px')
  })

  it('无面板偏好:主题与默认面板宽度(400,与最小宽度一致)均正常', () => {
    runBoot({ tauri: true })
    expect(document.documentElement.classList.contains('dark')).toBe(true)
    expect(document.documentElement.style.getPropertyValue('--ai-panel-width')).toBe('400px')
    expect(document.documentElement.style.getPropertyValue('--ai-panel-occupy')).toBe('406px')
  })

  it('显式浅色主题:即使 Tauri 也不加 dark(用户选择优先)', () => {
    runBoot({ panelWidth: 600, theme: 'light', tauri: true })
    expect(document.documentElement.classList.contains('dark')).toBe(false)
    expect(document.documentElement.style.getPropertyValue('--ai-panel-width')).toBe('600px')
  })

  it('非法面板宽度:回退默认 400 并继续主题初始化', () => {
    runBoot({ panelWidth: 100, tauri: true })
    expect(document.documentElement.style.getPropertyValue('--ai-panel-width')).toBe('400px')
    expect(document.documentElement.classList.contains('dark')).toBe(true)
  })

  it('防回退:旧版本(v6)残留宽度(含旧默认 480)一律回 400', () => {
    runBoot({ panelWidth: 480, panelVersion: 6 })
    expect(document.documentElement.style.getPropertyValue('--ai-panel-width')).toBe('400px')
    expect(document.documentElement.style.getPropertyValue('--ai-panel-occupy')).toBe('406px')

    runBoot({ panelWidth: 600, panelVersion: 6 })
    expect(document.documentElement.style.getPropertyValue('--ai-panel-width')).toBe('400px')
  })

  it('防回退:新版本(v7)低于最小宽度 400 的值也回退 400', () => {
    runBoot({ panelWidth: 380 })
    expect(document.documentElement.style.getPropertyValue('--ai-panel-width')).toBe('400px')
  })

  it('非 Tauri Web 端:不注入桌面深色,但面板宽度照常', () => {
    runBoot({ panelWidth: 640 })
    expect(document.documentElement.classList.contains('dark')).toBe(false)
    expect(document.documentElement.style.getPropertyValue('--ai-panel-width')).toBe('640px')
  })

  it('存过折叠偏好(sidebar-collapsed=true):压窄 --sidebar-width 并打预水合折叠标记', () => {
    runBoot({ sidebarCollapsed: true, sidebarWidth: 132 })
    expect(document.documentElement.style.getPropertyValue('--sidebar-width')).toBe('60px')
    expect(document.documentElement.getAttribute('data-sidebar-prehydrate-collapsed')).toBe('true')
  })

  it('展开偏好(sidebar-collapsed=false)/无偏好:不打预水合折叠标记,宽度按存储值', () => {
    runBoot({ sidebarCollapsed: false, sidebarWidth: 132 })
    expect(document.documentElement.hasAttribute('data-sidebar-prehydrate-collapsed')).toBe(false)
    expect(document.documentElement.style.getPropertyValue('--sidebar-width')).toBe('132px')

    runBoot()
    expect(document.documentElement.hasAttribute('data-sidebar-prehydrate-collapsed')).toBe(false)
    expect(document.documentElement.style.getPropertyValue('--sidebar-width')).toBe('140px')
  })

  it('窄视口(<1024)即使未折叠：内联脚本也把 --sidebar-width 压成折叠宽，AI 面板/浮层与 60px 侧栏同源', () => {
    runBoot({ sidebarCollapsed: false, sidebarWidth: 130, narrow: true })
    expect(document.documentElement.style.getPropertyValue('--sidebar-width')).toBe('60px')
    expect(document.documentElement.hasAttribute('data-sidebar-prehydrate-collapsed')).toBe(false)
  })

  it('宽视口下未折叠仍保留存储宽度，不会被窄视口分支误压窄', () => {
    runBoot({ sidebarCollapsed: false, sidebarWidth: 130, narrow: false })
    expect(document.documentElement.style.getPropertyValue('--sidebar-width')).toBe('130px')
  })

  it('首屏宽度解析与 parseSidebarWidth 同口径:小数四舍五入,带单位等非法值回落默认', () => {
    runBoot({ sidebarWidth: '132.5' })
    expect(document.documentElement.style.getPropertyValue('--sidebar-width')).toBe('133px')

    runBoot({ sidebarWidth: '170px' })
    expect(document.documentElement.style.getPropertyValue('--sidebar-width')).toBe('140px')

    // 旧版 160/220 存档已超出新上限 140,首屏与客户端统一回落到默认 140。
    runBoot({ sidebarWidth: '160' })
    expect(document.documentElement.style.getPropertyValue('--sidebar-width')).toBe('140px')
  })

  it('只有 localStorage 的老用户:内联脚本把折叠偏好回写为 cookie(下一次请求 SSR 直接出折叠态)', () => {
    runBoot({ sidebarCollapsed: true, sidebarWidth: 132 })
    expect(document.cookie).toContain('sidebar-collapsed=true')
  })

  it('只有折叠 cookie、localStorage 为空(新设备/清过存储):按 cookie 压窄并回填 localStorage', () => {
    runBoot({ cookieCollapsed: true })
    expect(document.documentElement.style.getPropertyValue('--sidebar-width')).toBe('60px')
    expect(document.documentElement.getAttribute('data-sidebar-prehydrate-collapsed')).toBe('true')
    expect(window.localStorage.getItem('sidebar-collapsed')).toBe('true')
  })

  it('cookie 与 localStorage 冲突时以 cookie 为准(与 SSR 渲染口径一致,首屏不闪回)', () => {
    runBoot({ cookieCollapsed: true, sidebarCollapsed: false })
    expect(document.documentElement.style.getPropertyValue('--sidebar-width')).toBe('60px')
    expect(window.localStorage.getItem('sidebar-collapsed')).toBe('true')
  })
})
