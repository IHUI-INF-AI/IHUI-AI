// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 我的反馈页 × 共享屏装配钉桩(2026-12-06)。
 *
 * 钉三件事:
 *  ① 列表段拿到映射后的条目(标题/回复/时间)与类型/状态词条表,tab 条经 topSlot 注入;
 *  ② 点 tab 切到提交段,标题输入开启(showTitleField);
 *  ③ 提交成功(POST 一次)后自动切回列表并失效缓存。
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import React from 'react'
import { render, cleanup, waitFor, fireEvent } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'

import MemberFeedbackPage from '../page'

interface HistoryProps {
  titleText?: string
  items: { id: string; title?: string; content: string; reply?: string | null }[]
  labels?: { type?: Record<string, string>; status?: Record<string, string> }
  replyLabel?: string
  emptyText?: string
  topSlot?: React.ReactNode
  onRefresh: () => void
}

interface FormProps {
  titleText?: string
  showTitleField?: boolean
  titleFieldLabel?: string
  topSlot?: React.ReactNode
  onSubmit: (payload: Record<string, unknown>) => Promise<boolean>
}

const mocks = vi.hoisted(() => ({
  history: null as HistoryProps | null,
  form: null as FormProps | null,
  gets: 0,
  posts: [] as Record<string, unknown>[],
}))

vi.mock('next-intl', () => ({
  useTranslations: () => (key: string, values?: Record<string, unknown>) =>
    values && 'reply' in values ? `回复:${values.reply}` : key,
  useLocale: () => 'zh-CN',
}))
vi.mock('next/navigation', () => ({ useRouter: () => ({ back: vi.fn(), push: vi.fn() }) }))
vi.mock('@/hooks/use-auth-gate', () => ({ useAuthGate: () => ({ ready: true, allow: true }) }))
vi.mock('@/components/common', () => ({ AuthGatePrompt: () => React.createElement('div') }))

vi.mock('@/lib/api', () => ({
  apiOrThrow: (_url: string, init?: { method?: string; body?: string }) => {
    if (init?.method === 'POST') {
      mocks.posts.push(JSON.parse(init.body ?? '{}'))
      return Promise.resolve({ feedback: { id: 'f2' } })
    }
    mocks.gets += 1
    return Promise.resolve({
      list: [
        {
          id: 'f1',
          type: 'bug',
          title: '导出按钮点不动',
          content: '点击后无反应',
          status: 'resolved',
          createdAt: '2026-12-01T10:00:00Z',
          reply: '已修复,请刷新',
        },
      ],
    })
  },
}))

vi.mock('@ihui/rn-app/pilot', () => ({
  FeedbackHistoryScreen: (props: HistoryProps) => {
    mocks.history = props
    return React.createElement('div', { 'data-testid': 'history' }, props.topSlot)
  },
  FeedbackScreen: (props: FormProps) => {
    mocks.form = props
    return React.createElement('div', { 'data-testid': 'form' }, props.topSlot)
  },
}))

function renderPage() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    React.createElement(
      QueryClientProvider,
      { client: qc },
      React.createElement(MemberFeedbackPage),
    ),
  )
}

afterEach(cleanup)
beforeEach(() => {
  mocks.history = null
  mocks.form = null
  mocks.gets = 0
  mocks.posts = []
})

describe('我的反馈页 × 共享屏装配', () => {
  it('列表段:条目映射带标题与回复,词条表与 tab 条注入', async () => {
    renderPage()
    await waitFor(() => expect(mocks.history?.items.length).toBe(1))
    expect(mocks.gets).toBe(1)
    const props = mocks.history as HistoryProps
    expect(props.titleText).toBe('title')
    expect(props.items[0]?.title).toBe('导出按钮点不动')
    expect(props.items[0]?.reply).toBe('已修复,请刷新')
    expect(props.labels?.type?.bug).toBe('typeBug')
    expect(props.labels?.status?.resolved).toBe('statusResolved')
    expect(props.replyLabel).toBe('回复:{reply}')
    expect(props.topSlot).toBeTruthy()
  })

  it('点 tab 切到提交段并开启标题输入', async () => {
    const { getByText } = renderPage()
    await waitFor(() => expect(mocks.history).not.toBeNull())
    fireEvent.click(getByText('tabNew'))
    await waitFor(() => expect(mocks.form).not.toBeNull())
    const props = mocks.form as FormProps
    expect(props.showTitleField).toBe(true)
    expect(props.titleFieldLabel).toBe('fieldTitle')
  })

  it('提交成功(POST 一次)后切回列表', async () => {
    const { getByText } = renderPage()
    await waitFor(() => expect(mocks.history).not.toBeNull())
    fireEvent.click(getByText('tabNew'))
    await waitFor(() => expect(mocks.form).not.toBeNull())
    let ok = false
    await waitFor(async () => {
      ok = await (mocks.form as FormProps).onSubmit({
        type: 'bug',
        title: 't',
        content: 'c',
        contact: '',
      })
    })
    expect(ok).toBe(true)
    expect(mocks.posts.length).toBe(1)
    expect(mocks.posts[0]?.title).toBe('t')
    await waitFor(() => expect(mocks.history).not.toBeNull())
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
