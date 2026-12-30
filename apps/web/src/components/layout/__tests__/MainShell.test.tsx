// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import React from 'react'
import { render, act, cleanup } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'

// 用 ref 捕获 GlobalShell 传给 Sidebar 的 mobileOpen / onOpenMobile / onCloseMobile。
// 2026-12-27 起移动端菜单入口已收回侧边栏头部（SidebarHeader 展开/收回按钮），
// GlobalShell 不再渲染旧顶栏/悬浮汉堡按钮；这里验证壳层传给 Sidebar 的抽屉状态闭环。
let capturedCloseMobile: (() => void) | null = null
let capturedOpenMobile: (() => void) | null = null
let capturedMobileOpen = false

// 2026-11-07 实现侧变更:GlobalShell 的侧栏 fallback 宽度引用 `SIDEBAR_WIDTH`
// (几何档 rnGeometry.drawerWidth) —— mock 保留真实导出,避免渲染期常量 undefined。
vi.mock('@/components/sidebar', async (importOriginal) => {
  const actual = (await importOriginal()) as Record<string, unknown>
  return {
    ...actual,
    Sidebar: (props: {
      mobileOpen: boolean
      onCloseMobile: () => void
      onOpenMobile?: () => void
    }) => {
      capturedMobileOpen = props.mobileOpen
      capturedCloseMobile = props.onCloseMobile
      capturedOpenMobile = props.onOpenMobile ?? null
      return <div data-testid="sidebar" data-open={String(props.mobileOpen)} />
    },
    // TagsView 经由 path-labels.ts 间接导入 FLAT_NAV_ITEMS,需要在 mock 中提供
    FLAT_NAV_ITEMS: [],
    ALL_NAV_HREFS: [],
    NAV_GROUPS: [],
  }
})
vi.mock('@/components/common/PageSkeleton', () => ({
  PageSkeleton: () => null,
}))

vi.mock('@/components/common', async (importOriginal) => {
  const actual = (await importOriginal()) as Record<string, unknown>
  return {
    ...actual,
    PWAInstallPrompt: () => null,
    PWAUpdatePrompt: () => null,
    PwaUpdateWatcher: () => null,
    AppVersionGatePrompt: () => null,
    NavigationProgress: () => null,
    UpdatePrompt: () => null,
  }
})
vi.mock('@/components/ai/ai-side-panel', () => ({
  AISidePanel: () => null,
}))
// 2026-12-06 全量面修复:TagsView → @/components/business 的 SearchBar 会经
// search-input-rn 拉入 RN 源码(Flow 语法),Vitest 无法解析。本测试只验移动菜单
// toggle/Esc/onCloseMobile,搜索框用空替身即可。
vi.mock('@/components/business', () => ({
  SearchBar: () => null,
}))

// Mock next-intl:GlobalShell 用 useTranslations('a11y') 解析菜单按钮的 aria-label。
// 单元测试不依赖真实 messages 文件,直接提供 a11y.menu 字面值,使 getByRole 能按 name 定位。
// 同时提供 ja/ko 翻译,验证跨语言环境下菜单按钮依然能按翻译后的名称被找到。
const { MESSAGES_BY_LOCALE, currentLocale } = vi.hoisted(() => {
  const map: Record<string, Record<string, Record<string, string>>> = {
    'zh-CN': { a11y: { menu: '菜单' } },
    en: { a11y: { menu: 'Menu' } },
    ja: { a11y: { menu: 'メニュー' } },
    ko: { a11y: { menu: '메뉴' } },
    'zh-TW': { a11y: { menu: '選單' } },
  }
  return {
    MESSAGES_BY_LOCALE: map,
    currentLocale: { value: 'zh-CN' as keyof typeof map },
  }
})

function __setMockLocale(locale: keyof typeof MESSAGES_BY_LOCALE) {
  currentLocale.value = locale
}

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn(), prefetch: vi.fn() }),
  usePathname: () => '/',
  useSearchParams: () => new URLSearchParams(),
}))

vi.mock('next-intl', () => ({
  useTranslations: (ns: string) => {
    const msgs = MESSAGES_BY_LOCALE[currentLocale.value]?.[ns] ?? {}
    const translate = (key: string) => msgs[key] ?? key
    return Object.assign(translate, { has: (key: string) => key in msgs }) as typeof translate
  },
  // 部分布局子组件调用 useLocale,缺失会让整组测试红
  useLocale: () => currentLocale.value,
}))

import { GlobalShell } from '../GlobalShell'
import { TooltipProvider } from '@/components/feedback'

// GlobalShell 间接挂载 workspace-permission-request-dialog → usePermissionRequest → useQueryClient,
// 测试需用 QueryClientProvider 包裹,避免 "No QueryClient set" 错误。
let queryClient: QueryClient
function Wrapper({ children }: { children: React.ReactNode }) {
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>{children}</TooltipProvider>
    </QueryClientProvider>
  )
}

describe('GlobalShell 移动端菜单 toggle 行为', () => {
  beforeEach(() => {
    if (typeof window !== 'undefined' && !window.matchMedia) {
      window.matchMedia = ((query: string) => ({
        matches: false,
        media: query,
        onchange: null,
        addListener: () => {},
        removeListener: () => {},
        addEventListener: () => {},
        removeEventListener: () => {},
        dispatchEvent: () => false,
      })) as unknown as typeof window.matchMedia
    }
    if (
      typeof globalThis !== 'undefined' &&
      !(globalThis as { ResizeObserver?: unknown }).ResizeObserver
    ) {
      class MockResizeObserver {
        observe() {}
        unobserve() {}
        disconnect() {}
      }
      ;(globalThis as { ResizeObserver: unknown }).ResizeObserver = MockResizeObserver
    }
    localStorage.clear()
    capturedCloseMobile = null
    capturedOpenMobile = null
    capturedMobileOpen = false
    __setMockLocale('zh-CN')
    queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  })

  afterEach(() => {
    cleanup()
  })

  it('侧边栏入口打开 → 关闭:壳层 mobileOpen 状态闭环', () => {
    render(
      <GlobalShell>
        <div>content</div>
      </GlobalShell>,
      { wrapper: Wrapper },
    )
    expect(capturedMobileOpen, '初始应关闭').toBe(false)
    expect(capturedOpenMobile, 'Sidebar 应收到 onOpenMobile').not.toBeNull()

    act(() => capturedOpenMobile!())
    expect(capturedMobileOpen, '侧边栏入口应打开移动抽屉').toBe(true)

    act(() => capturedCloseMobile!())
    expect(capturedMobileOpen, '关闭回调应关闭移动抽屉').toBe(false)
  })

  it('Esc 键关闭移动端侧边栏', () => {
    render(
      <GlobalShell>
        <div>content</div>
      </GlobalShell>,
      { wrapper: Wrapper },
    )
    act(() => capturedOpenMobile!())
    expect(capturedMobileOpen).toBe(true)

    act(() => {
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
    })
    expect(capturedMobileOpen, 'Esc 应关闭').toBe(false)
  })

  it('onCloseMobile 关闭抽屉', () => {
    render(
      <GlobalShell>
        <div>content</div>
      </GlobalShell>,
      { wrapper: Wrapper },
    )
    act(() => capturedOpenMobile!())
    expect(capturedMobileOpen).toBe(true)

    expect(capturedCloseMobile, 'Sidebar 应收到 onCloseMobile').not.toBeNull()
    act(() => capturedCloseMobile!())
    expect(capturedMobileOpen, 'onCloseMobile 应关闭').toBe(false)
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
