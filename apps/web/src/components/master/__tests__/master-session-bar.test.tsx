// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

// next-intl：真站有 provider，组件单测没有；按 zh-CN 真词条解析，断言照旧读中文。
vi.mock('next-intl', async () => {
  const { default: zh } = await import('@ihui/i18n/messages/web/zh-CN.json')
  const lookup = (ns: string, key: string) => {
    let node: unknown = zh
    for (const part of `${ns}.${key}`.split('.')) {
      node = (node as Record<string, unknown> | undefined)?.[part]
    }
    return typeof node === 'string' ? node : key
  }
  const nsCache = new Map<string, (key: string, values?: Record<string, unknown>) => string>()
  const withNs = (ns: string) => {
    const cached = nsCache.get(ns)
    if (cached) return cached
    const fn = (key: string, values?: Record<string, unknown>) =>
      lookup(ns, key).replace(/\{(\w+)\}/g, (m, k) =>
        values && k in values ? String(values[k]) : m,
      )
    nsCache.set(ns, fn)
    return fn
  }
  return {
    useTranslations: (ns = '') => withNs(ns),
    useLocale: () => 'zh-CN',
    NextIntlClientProvider: ({ children }: { children: unknown }) => children,
  }
})

import { failEnvelope, okEnvelope } from './envelope-response'

const toastMock = vi.hoisted(() => ({
  success: vi.fn(),
  error: vi.fn(),
  info: vi.fn(),
}))
vi.mock('@/components/common/Toaster', () => ({ toast: toastMock }))

// 唯一搜索框已收口到共享 SearchInput（点击展开面板，输入本体在面板里），面板本体由该组件
// 自己的单测覆盖；本文件只验业务筛选行为，故用总管域共用替身（search-input-stub）退化成受控 input。
vi.mock('@ihui/ui-react/search-input', async () => ({
  SearchInput: (await import('./search-input-stub')).SearchInputStub,
}))

const openLoginMock = vi.hoisted(() => vi.fn(() => true))
vi.mock('@/lib/login-dialog-trigger', () => ({ openLoginDialogOnce: openLoginMock }))

import { MasterSessionBar } from '../master-session-bar'
import { useAuthStore } from '@/stores/auth'

const SESSIONS = [
  {
    session_id: 'master-1',
    title: '整理周报',
    last_message: '已整理完',
    search_text: '整理周报 帮我把蓝色钥匙的故事写进去 已整理完',
    updated_at: '2026-12-02T10:00:00Z',
  },
  {
    session_id: 'master-2',
    title: '核对运行账本',
    last_message: '三个任务在跑',
    search_text: '核对运行账本 三个任务在跑',
    updated_at: '2026-12-01T10:00:00Z',
  },
]

beforeEach(() => {
  toastMock.success.mockReset()
  toastMock.error.mockReset()
  toastMock.info.mockReset()
  openLoginMock.mockClear()
  useAuthStore.setState({ isAuthenticated: true })
})

afterEach(() => {
  vi.useRealTimers()
  cleanup()
  vi.unstubAllGlobals()
})

function renderBar(props: Partial<Parameters<typeof MasterSessionBar>[0]> = {}) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  })
  return render(
    <QueryClientProvider client={queryClient}>
      <MasterSessionBar
        sessionId="master-1"
        onSwitch={vi.fn()}
        onNew={vi.fn()}
        onCurrentDeleted={vi.fn()}
        {...props}
      />
    </QueryClientProvider>,
  )
}

describe('MasterSessionBar 打磨（2026-12-16）', () => {
  it('待删确认 3 秒后自动复位，不会一直挂着一个一点就真删的确认', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() => okEnvelope({ total: 2, sessions: SESSIONS })),
    )
    renderBar()
    fireEvent.click(screen.getByText('历史对话'))
    await screen.findByText('整理周报')

    vi.useFakeTimers()
    fireEvent.click(screen.getByRole('button', { name: '删除「整理周报」' }))
    expect(screen.getByRole('button', { name: '再点一次确认删除「整理周报」' })).toBeTruthy()

    act(() => {
      vi.advanceTimersByTime(3000)
    })
    expect(screen.getByRole('button', { name: '删除「整理周报」' })).toBeTruthy()
    expect(screen.queryByRole('button', { name: '再点一次确认删除「整理周报」' })).toBeNull()
  })

  it('搜索能命中早期正文里的关键词，而不是只看标题和末条消息', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() => okEnvelope({ total: 2, sessions: SESSIONS })),
    )
    renderBar()
    fireEvent.click(screen.getByText('历史对话'))
    await screen.findByText('整理周报')

    fireEvent.change(screen.getByLabelText('搜索历史对话'), { target: { value: '蓝色钥匙' } })
    expect(screen.getByText('整理周报')).toBeTruthy()
    expect(screen.queryByText('核对运行账本')).toBeNull()
  })

  it('历史对话超过一页时可以继续加载更早的会话', async () => {
    const pageOne = Array.from({ length: 30 }, (_, index) => ({
      session_id: `master-page1-${index}`,
      title: `旧对话 ${index}`,
      last_message: `内容 ${index}`,
      updated_at: '2026-12-02T10:00:00Z',
    }))
    const pageTwo = [
      {
        session_id: 'master-old',
        title: '很久以前的一段',
        last_message: '更早的消息',
        updated_at: '2026-11-01T10:00:00Z',
      },
    ]
    const fetchMock = vi.fn((url: string) =>
      okEnvelope(
        String(url).includes('offset=30')
          ? { total: 31, sessions: pageTwo }
          : { total: 31, sessions: pageOne },
      ),
    )
    vi.stubGlobal('fetch', fetchMock)
    renderBar()
    fireEvent.click(screen.getByText('历史对话'))
    await screen.findByText('旧对话 0')
    expect(screen.getByText('已加载 30 / 共 31 条')).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: '加载更早的对话' }))
    await screen.findByText('很久以前的一段')
    expect(fetchMock.mock.calls.some(([url]) => String(url).includes('offset=30'))).toBe(true)
    expect(screen.queryByRole('button', { name: '加载更早的对话' })).toBeNull()
  })

  it('搜索更早的历史时会自动加载下一页，不只搜最近 30 条', async () => {
    const pageOne = Array.from({ length: 30 }, (_, index) => ({
      session_id: `master-page1-${index}`,
      title: `旧对话 ${index}`,
      last_message: `内容 ${index}`,
      updated_at: '2026-12-02T10:00:00Z',
    }))
    const pageTwo = [
      {
        session_id: 'master-old',
        title: '很久以前的一段',
        last_message: '更早的消息',
        updated_at: '2026-11-01T10:00:00Z',
      },
    ]
    const fetchMock = vi.fn((url: string) =>
      okEnvelope(
        String(url).includes('offset=30')
          ? { total: 31, sessions: pageTwo }
          : { total: 31, sessions: pageOne },
      ),
    )
    vi.stubGlobal('fetch', fetchMock)
    renderBar()
    fireEvent.click(screen.getByText('历史对话'))
    await screen.findByText('旧对话 0')

    fireEvent.change(screen.getByLabelText('搜索历史对话'), { target: { value: '很久以前' } })
    expect(await screen.findByText('很久以前的一段')).toBeTruthy()
    expect(fetchMock.mock.calls.some(([url]) => String(url).includes('offset=30'))).toBe(true)
  })

  it('打开历史对话后焦点直接进入搜索框，输入就能筛选', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() => okEnvelope({ total: 2, sessions: SESSIONS })),
    )
    renderBar()
    fireEvent.click(screen.getByText('历史对话'))
    const search = await screen.findByLabelText('搜索历史对话')
    await waitFor(() => expect(document.activeElement).toBe(search))

    fireEvent.change(search, { target: { value: '蓝色钥匙' } })
    expect(screen.getByText('整理周报')).toBeTruthy()
    expect(screen.queryByText('核对运行账本')).toBeNull()
  })

  it('按 Esc 只收起历史下拉，不把正在改名的输入态留在后台', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() => okEnvelope({ total: 2, sessions: SESSIONS })),
    )
    renderBar()
    fireEvent.click(screen.getByText('历史对话'))
    await screen.findByText('整理周报')

    fireEvent.click(screen.getByRole('button', { name: '重命名「整理周报」' }))
    expect(screen.getByLabelText('会话新名称')).toBeTruthy()
    // 改名输入里的 Esc 只退出改名、不关下拉，焦点还回该行的重命名按钮
    fireEvent.keyDown(screen.getByLabelText('会话新名称'), { key: 'Escape' })
    expect(screen.queryByLabelText('会话新名称')).toBeNull()
    expect(screen.getByText('整理周报')).toBeTruthy()
    expect(document.activeElement).toBe(screen.getByRole('button', { name: '重命名「整理周报」' }))

    // 下拉里再按 Esc 才收起整块
    fireEvent.keyDown(window, { key: 'Escape' })
    expect(screen.queryByText('整理周报')).toBeNull()
    const trigger = screen.getByText('历史对话').closest('button')
    expect(trigger?.getAttribute('aria-expanded')).toBe('false')
    expect(document.activeElement).toBe(trigger)
  })

  it('点取消改名后焦点回到该行的重命名按钮', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() => okEnvelope({ total: 2, sessions: SESSIONS })),
    )
    renderBar()
    fireEvent.click(screen.getByText('历史对话'))
    await screen.findByText('整理周报')

    fireEvent.click(screen.getByRole('button', { name: '重命名「整理周报」' }))
    expect(document.activeElement).toBe(screen.getByLabelText('会话新名称'))
    fireEvent.click(screen.getByRole('button', { name: '取消改名' }))
    expect(screen.queryByLabelText('会话新名称')).toBeNull()
    expect(document.activeElement).toBe(screen.getByRole('button', { name: '重命名「整理周报」' }))
  })

  it('会话列表读取失败时给「重新读取」，点了真的再拉一次', async () => {
    let attempts = 0
    vi.stubGlobal(
      'fetch',
      vi.fn((url: string) => {
        if (!String(url).includes('/chat/sessions')) {
          return okEnvelope({ items: [], total: 0, unread: 0, seen_at: null })
        }
        attempts += 1
        return attempts === 1
          ? failEnvelope('服务暂时不可用', 400)
          : okEnvelope({ total: 2, sessions: SESSIONS })
      }),
    )
    renderBar()
    fireEvent.click(screen.getByText('历史对话'))
    await screen.findByText('会话列表读取失败，稍后再试。')

    fireEvent.click(screen.getByRole('button', { name: '重新读取' }))
    await screen.findByText('整理周报')
    expect(attempts).toBe(2)
  })

  it('会话改名输入组字时按回车不提交，落字后再按才真正改名', async () => {
    let patches = 0
    vi.stubGlobal(
      'fetch',
      vi.fn((url: string, init?: RequestInit) => {
        if (String(url).includes('/chat/sessions') && init?.method === 'PATCH') {
          patches += 1
          return okEnvelope({ title: '本周周报' })
        }
        return okEnvelope({ total: 2, sessions: SESSIONS })
      }),
    )
    renderBar()
    fireEvent.click(screen.getByText('历史对话'))
    await screen.findByText('整理周报')

    fireEvent.click(screen.getByRole('button', { name: '重命名「整理周报」' }))
    const input = screen.getByLabelText('会话新名称')
    fireEvent.change(input, { target: { value: '本周周报' } })
    fireEvent.keyDown(input, { key: 'Enter', isComposing: true })
    expect(patches).toBe(0)
    expect(screen.getByLabelText('会话新名称')).toBeTruthy()

    fireEvent.keyDown(input, { key: 'Enter' })
    await waitFor(() => expect(patches).toBe(1))
  })

  it('改名失败要给明确提示，并保留行内输入让用户重试', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn((url: string, init?: RequestInit) => {
        if (String(url).includes('/chat/sessions') && init?.method === 'PATCH') {
          return failEnvelope('名称太长', 400)
        }
        return okEnvelope({ total: 2, sessions: SESSIONS })
      }),
    )
    renderBar()
    fireEvent.click(screen.getByText('历史对话'))
    await screen.findByText('整理周报')

    fireEvent.click(screen.getByRole('button', { name: '重命名「整理周报」' }))
    const input = screen.getByLabelText('会话新名称')
    fireEvent.change(input, { target: { value: '本周周报' } })
    fireEvent.keyDown(input, { key: 'Enter' })

    await waitFor(() => expect(toastMock.error).toHaveBeenCalled())
    expect(toastMock.error.mock.calls[0]?.[0]).toBe('名称没改成')
    expect(screen.getByLabelText('会话新名称')).toBeTruthy()
  })

  it('总管正在回答时点切换或新对话不会静默无反应，而是明确说为什么现在不能切', async () => {
    const onSwitch = vi.fn()
    const onNew = vi.fn()
    vi.stubGlobal(
      'fetch',
      vi.fn(() => okEnvelope({ total: 2, sessions: SESSIONS })),
    )
    renderBar({ busy: true, sessionId: 'master-2', onSwitch, onNew })
    fireEvent.click(screen.getByText('历史对话'))
    await screen.findByText('整理周报')

    fireEvent.click(screen.getByText('整理周报'))
    expect(onSwitch).not.toHaveBeenCalled()
    expect(toastMock.info).toHaveBeenCalledWith(
      '总管正在回答，等它说完再切换对话',
      expect.objectContaining({ description: expect.any(String) }),
    )

    fireEvent.click(screen.getByRole('button', { name: '新对话' }))
    expect(onNew).not.toHaveBeenCalled()
    expect(toastMock.info).toHaveBeenLastCalledWith(
      '总管正在回答，等它说完再新开对话',
      expect.objectContaining({ description: expect.any(String) }),
    )
  })

  it('删除失败要给明确提示，且不会误报当前会话已被删', async () => {
    const onCurrentDeleted = vi.fn()
    vi.stubGlobal(
      'fetch',
      vi.fn((url: string, init?: RequestInit) => {
        if (String(url).includes('/chat/sessions/') && init?.method === 'DELETE') {
          return failEnvelope('删不掉', 500)
        }
        return okEnvelope({ total: 2, sessions: SESSIONS })
      }),
    )
    renderBar({ onCurrentDeleted })
    fireEvent.click(screen.getByText('历史对话'))
    await screen.findByText('整理周报')

    fireEvent.click(screen.getByRole('button', { name: '删除「整理周报」' }))
    fireEvent.click(screen.getByRole('button', { name: '再点一次确认删除「整理周报」' }))

    await waitFor(() => expect(toastMock.error).toHaveBeenCalled())
    expect(toastMock.error.mock.calls[0]?.[0]).toBe('没删掉这段对话')
    expect(onCurrentDeleted).not.toHaveBeenCalled()
  })

  it('游客点历史对话与值班汇报只唤起登录，不请求接口也不展开空白面板', () => {
    useAuthStore.setState({ isAuthenticated: false })
    const fetchMock = vi.fn()
    vi.stubGlobal('fetch', fetchMock)
    renderBar()

    fireEvent.click(screen.getByText('历史对话'))
    expect(openLoginMock).toHaveBeenCalledWith('/master')
    expect(screen.queryByText('整理周报')).toBeNull()

    fireEvent.click(screen.getByText('值班汇报'))
    expect(openLoginMock).toHaveBeenCalledTimes(2)
    expect(screen.queryByRole('dialog', { name: '值班汇报' })).toBeNull()
    expect(fetchMock).not.toHaveBeenCalled()
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
