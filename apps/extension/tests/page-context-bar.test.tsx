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
import type { Mock } from 'vitest'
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
let onPick: Mock<(prompt: string) => void>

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
  onPick = vi.fn<(prompt: string) => void>()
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
  it('显示当前网页标题', async () => {
    stubActiveTab({ title: '订单列表 - IHUI', url: 'https://aizhs.top/orders' })
    await mount()
    const bar = container.querySelector('[data-testid="ext-page-context"]')
    expect(bar?.textContent).toContain('订单列表 - IHUI')
  })

  it('注入页面上下文但不带 query 串', async () => {
    stubActiveTab({ title: '订单列表', url: 'https://aizhs.top/orders/12345?token=SECRET' })
    await mount()
    const btn = container.querySelector(
      '[data-testid="ext-page-assist-analyze"]',
    ) as HTMLButtonElement | null
    expect(btn).not.toBeNull()
    await act(async () => {
      btn?.click()
    })
    expect(onPick).toHaveBeenCalledTimes(1)
    const prompt = onPick.mock.calls[0]?.[0] as string
    expect(prompt).toContain('https://aizhs.top/orders/12345')
    expect(prompt).not.toContain('SECRET')
  })

  it('chrome:// 页面不显示感知条', async () => {
    stubActiveTab({ title: '新标签页', url: 'chrome://newtab/' })
    await mount()
    expect(container.querySelector('[data-testid="ext-page-context"]')).toBeNull()
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
