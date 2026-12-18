// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// @vitest-environment happy-dom

/**
 * 扩展端 AI 情报页回归：锁死「新资讯接口 + 统一详情路由」，
 * 防止再退回已 404 的 /ai-news/{id} 或旧 /api/ai-feed。
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'

const { fetchApi, openInWeb } = vi.hoisted(() => ({
  fetchApi: vi.fn(),
  openInWeb: vi.fn(),
}))

vi.mock('@ihui/api-client', () => ({ fetchApi }))
vi.mock('../lib/open-in-web', () => ({ openInWeb }))
vi.mock('../src/i18n', () => ({
  useI18n: () => ({
    t: (key: string) => key,
    locale: 'zh-CN' as const,
    setLocale: () => {},
  }),
}))

import AiNewsPage from '../entrypoints/sidepanel/pages/AiNewsPage'

let container: HTMLDivElement
let root: Root

async function mount() {
  await act(async () => {
    root.render(<AiNewsPage />)
  })
  await act(async () => {
    await Promise.resolve()
  })
}

beforeEach(() => {
  fetchApi.mockReset()
  openInWeb.mockReset()
  container = document.createElement('div')
  document.body.appendChild(container)
  root = createRoot(container)
  Object.defineProperty(globalThis, 'IS_REACT_ACT_ENVIRONMENT', { value: true, writable: true })
})

afterEach(() => {
  act(() => root.unmount())
  container.remove()
})

describe('扩展端 AI 情报页', () => {
  it('请求新接口并渲染标题/来源/日期', async () => {
    fetchApi.mockResolvedValue({
      success: true,
      data: {
        items: [
          {
            id: 'news-1',
            title: 'OpenAI 发布新模型',
            summary: '模型能力升级',
            source: 'openai',
            publishedAt: '2026-11-30T08:00:00.000Z',
          },
        ],
        total: 1,
        limit: 20,
        offset: 0,
      },
    })

    await mount()

    expect(fetchApi).toHaveBeenCalledWith('/api/ai-world/news?limit=20&offset=0')
    expect(container.textContent).toContain('OpenAI 发布新模型')
    expect(container.textContent).toContain('openai')
  })

  it('点击条目走统一详情 /ai-world/{id}，不再走已 404 的 /ai-news/{id}', async () => {
    fetchApi.mockResolvedValue({
      success: true,
      data: {
        items: [
          {
            id: 'news/with space',
            title: '可点击条目',
            summary: null,
            source: 'source',
            publishedAt: null,
          },
        ],
        total: 1,
        limit: 20,
        offset: 0,
      },
    })

    await mount()

    const card = container.querySelector('.cursor-pointer')
    expect(card).toBeTruthy()
    await act(async () => {
      ;(card as HTMLElement).click()
    })

    expect(openInWeb).toHaveBeenCalledWith('/news/ai-world/news%2Fwith%20space')
    expect(openInWeb.mock.calls[0]?.[0]).not.toContain('/ai-news/')
  })

  it('接口失败显示错误并可重试', async () => {
    fetchApi.mockResolvedValueOnce({ success: false, error: '服务暂不可用' })
    await mount()

    expect(container.textContent).toContain('服务暂不可用')
    const retry = container.querySelector('button')
    expect(retry).toBeTruthy()

    fetchApi.mockResolvedValueOnce({
      success: true,
      data: { items: [], total: 0, limit: 20, offset: 0 },
    })
    await act(async () => {
      ;(retry as HTMLElement).click()
    })
    await act(async () => {
      await Promise.resolve()
    })

    expect(container.textContent).toContain('common.empty')
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
