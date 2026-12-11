// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { beforeEach, describe, expect, it, vi } from 'vitest'
import { render, waitFor } from '@testing-library/react'

const captured: { props?: Record<string, unknown> } = {}

vi.mock('@ihui/rn-app/pilot', () => ({
  ToolsScreen: (props: Record<string, unknown>) => {
    captured.props = props
    return <div data-testid="tools-screen">screen</div>
  },
}))

const push = vi.fn()
vi.mock('next/navigation', () => ({ useRouter: () => ({ back: vi.fn(), push }) }))
vi.mock('next-intl', () => ({ useTranslations: () => (k: string) => k }))
vi.mock('@/hooks/use-theme', () => ({ useTheme: () => ({ resolvedTheme: 'dark' }) }))

const fetchApi = vi.fn()
vi.mock('@/lib/api', () => ({ fetchApi: (...a: unknown[]) => fetchApi(...a) }))

const refetch = vi.fn(async () => undefined)
vi.mock('@tanstack/react-query', async () => {
  // 用 Record 承接真实模块，避免 typeof import() 类型注解（consistent-type-imports 门禁）
  const actual = (await vi.importActual('@tanstack/react-query')) as Record<string, unknown>
  return {
    ...actual,
    useQuery: () => ({
      data: [
        { id: 't1', name: 'AI 助手', description: '对话工具', category: 'ai', url: '/chat' },
        { id: 't2', name: '外部站', description: '外链', category: 'dev', url: 'https://x.test' },
      ],
      isLoading: false,
      error: null,
      refetch,
    }),
  }
})

import ToolsPage from '../page'

describe('工具中心（共享屏承载器）', () => {
  beforeEach(() => {
    captured.props = undefined
    push.mockReset()
    refetch.mockClear()
  })

  it('工具按屏契约传下去，列数交给屏，暗色透传', async () => {
    render(<ToolsPage />)
    await waitFor(() => expect(captured.props).toBeDefined())
    const props = captured.props as {
      tools: unknown[]
      numColumns: number
      colorScheme: string
      loading: boolean
    }
    expect(props.tools).toHaveLength(2)
    expect(props.tools[0]).toEqual({
      id: 't1',
      name: 'AI 助手',
      description: '对话工具',
      category: 'ai',
      url: '/chat',
    })
    expect(props.numColumns).toBe(3)
    expect(props.colorScheme).toBe('dark')
    expect(props.loading).toBe(false)
  })

  it('站内链接走路由，站外链接开新窗', async () => {
    const open = vi.fn()
    vi.stubGlobal('open', open)

    render(<ToolsPage />)
    await waitFor(() => expect(captured.props).toBeDefined())
    const props = captured.props as { onOpenTool: (t: { url: string }) => void }

    props.onOpenTool({ url: '/chat' })
    expect(push).toHaveBeenCalledWith('/chat')

    props.onOpenTool({ url: 'https://x.test' })
    expect(open).toHaveBeenCalledWith('https://x.test', '_blank', 'noopener,noreferrer')
    vi.unstubAllGlobals()
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
