// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// @vitest-environment happy-dom

/**
 * 插件端页面感知条回归(2026-12-05):
 * 锁死三件事 —— ① web 页显示标题;② 注入的上下文含来源+路径、绝不含 query(可能带凭据);
 * ③ chrome:// 等非 http 页面不显示,不制造"AI 在看你不知道的页"。
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'

vi.mock('../src/i18n', () => ({
  useI18n: () => ({
    t: (key: string, params?: Record<string, string>) =>
      key === 'chat.pageAssist.looking' ? `AI 正在看: ${params?.page ?? ''}` : '分析本页',
    locale: 'zh-CN' as const,
    setLocale: () => {},
  }),
}))

import { PageContextBar } from '../entrypoints/sidepanel/components/PageContextBar'

let container: HTMLDivElement
let root: Root
let onPick: (prompt: string) => void
let onPickSpy: ReturnType<typeof vi.fn>

function stubActiveTab(tab: { title?: string; url?: string } | null) {
  ;(globalThis.chrome.tabs as unknown as { query: unknown }).query = vi.fn(async () =>
    tab ? [tab] : [],
  )
}

async function mount() {
  await act(async () => {
    root.render(<PageContextBar onPick={onPick} />)
  })
  await act(async () => {
    await Promise.resolve()
  })
}

beforeEach(() => {
  onPickSpy = vi.fn()
  onPick = onPickSpy as unknown as (prompt: string) => void
  container = document.createElement('div')
  document.body.appendChild(container)
  root = createRoot(container)
})

afterEach(() => {
  act(() => {
    root.unmount()
  })
  container.remove()
})

describe('PageContextBar', () => {
  it('自家站点:页名走共享字典,不显示浏览器标签标题', async () => {
    stubActiveTab({ title: '订单列表 - IHUI', url: 'https://aizhs.top/orders' })
    await mount()
    const bar = container.querySelector('[data-testid="ext-page-context"]')
    expect(bar?.textContent).toContain('订单')
    expect(bar?.textContent).not.toContain('订单列表 - IHUI')
  })

  it('外部网页:显示浏览器标签标题', async () => {
    stubActiveTab({ title: 'Example Domain', url: 'https://example.com/foo' })
    await mount()
    const bar = container.querySelector('[data-testid="ext-page-context"]')
    expect(bar?.textContent).toContain('Example Domain')
  })

  it('自家站点记录页:上下文带记录 ID,不带 query 串', async () => {
    stubActiveTab({ title: '订单列表', url: 'https://aizhs.top/orders/12345?token=SECRET' })
    await mount()
    const btn = container.querySelector(
      '[data-testid="ext-page-assist-analyze"]',
    ) as HTMLButtonElement | null
    expect(btn).not.toBeNull()
    await act(async () => {
      btn?.click()
    })
    expect(onPickSpy).toHaveBeenCalledTimes(1)
    const prompt = onPickSpy.mock.calls[0]?.[0] as string
    expect(prompt).toContain('https://aizhs.top/orders/12345')
    expect(prompt).toContain('当前页面记录 ID:12345')
    expect(prompt).not.toContain('SECRET')
  })

  it('chrome:// 页面不显示感知条', async () => {
    stubActiveTab({ title: '新标签页', url: 'chrome://newtab/' })
    await mount()
    expect(container.querySelector('[data-testid="ext-page-context"]')).toBeNull()
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
