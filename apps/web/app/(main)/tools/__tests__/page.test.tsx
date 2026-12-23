// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'

const fetchApi = vi.fn()
vi.mock('@/lib/api', () => ({ fetchApi: (...args: unknown[]) => fetchApi(...args) }))

const push = vi.fn()
vi.mock('next/navigation', () => ({ useRouter: () => ({ back: vi.fn(), push }) }))
vi.mock('next-intl', () => ({ useTranslations: () => (k: string) => k }))

import ToolsPage from '../page'

const OK_RESULT = {
  success: true,
  data: {
    list: [
      {
        id: 'builtin-pdf',
        name: 'PDF 工具台',
        description: 'PDF 合并、拆分与水印',
        url: '/tools/pdf',
        category: 'efficiency',
      },
      {
        id: 'builtin-stt',
        name: 'AI 语音转写',
        description: '语音转文字',
        url: '/tools/voice-stt',
        category: 'ai',
      },
      {
        id: 'builtin-mcp',
        name: 'MCP 插件商店',
        description: '给智能体接入外部工具',
        url: '/mcp-store',
        category: 'dev',
      },
      {
        id: 'bad-category',
        name: '未知分类工具',
        description: '不该显示',
        url: '/x',
        category: 'unknown',
      },
    ],
  },
}

describe('工具中心（Web 原生）', () => {
  afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
  })

  beforeEach(() => {
    fetchApi.mockReset()
    push.mockReset()
  })

  it('工具清单取自统一接口，三分类全部渲染，脏数据被丢弃', async () => {
    fetchApi.mockResolvedValue(OK_RESULT)
    render(<ToolsPage />)

    await waitFor(() => expect(screen.getByTestId('tool-card-builtin-pdf')).toBeTruthy())
    expect(fetchApi).toHaveBeenCalledWith('/api/tools?pageSize=100')
    expect(screen.getByTestId('tools-section-ai')).toBeTruthy()
    expect(screen.getByTestId('tools-section-dev')).toBeTruthy()
    expect(screen.getByTestId('tools-section-efficiency')).toBeTruthy()
    expect(screen.getByTestId('tool-card-builtin-stt')).toBeTruthy()
    expect(screen.getByTestId('tool-card-builtin-mcp')).toBeTruthy()
    expect(screen.queryByTestId('tool-card-bad-category')).toBeNull()
  })

  it('站内工具走路由，站外工具开新窗', async () => {
    const open = vi.fn()
    vi.stubGlobal('open', open)
    fetchApi.mockResolvedValue({
      success: true,
      data: {
        list: [
          {
            id: 'inside',
            name: '站内',
            description: '',
            url: '/tools/pdf',
            category: 'efficiency',
          },
          {
            id: 'outside',
            name: '站外',
            description: '',
            url: 'https://x.test',
            category: 'efficiency',
          },
        ],
      },
    })
    render(<ToolsPage />)

    await waitFor(() => expect(screen.getByTestId('tool-card-inside')).toBeTruthy())
    fireEvent.click(screen.getByTestId('tool-card-inside'))
    expect(push).toHaveBeenCalledWith('/tools/pdf')

    fireEvent.click(screen.getByTestId('tool-card-outside'))
    expect(open).toHaveBeenCalledWith('https://x.test', '_blank', 'noopener,noreferrer')
    vi.unstubAllGlobals()
  })

  it('加载失败展示错误并可重试', async () => {
    fetchApi.mockResolvedValueOnce({ success: false, error: '服务不可用' })
    fetchApi.mockResolvedValueOnce(OK_RESULT)
    render(<ToolsPage />)

    await waitFor(() => expect(screen.getByRole('alert')).toBeTruthy())
    fireEvent.click(within(screen.getByRole('alert')).getByRole('button'))
    await waitFor(() => expect(screen.getByTestId('tool-card-builtin-pdf')).toBeTruthy())
    expect(fetchApi).toHaveBeenCalledTimes(2)
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
