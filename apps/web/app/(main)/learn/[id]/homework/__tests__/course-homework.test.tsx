// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 课程作业页 × 共享屏装配钉桩(2026-12-06)。
 *
 * 钉三件事(其中②是此前的线上真相 bug):
 *  ① 未登录不发请求;登录后 deadline/endTime 归一成屏的 dueDate;
 *  ② 提交必须带作答链接:空链接只报 urlRequired 不发请求(旧页裸发空 POST,后端恒 400);
 *  ③ 有链接时 POST body 是 {url},成功后失效重取。
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import React from 'react'
import { render, cleanup, waitFor, act } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'

import CourseHomeworkPage from '../PageClient'

interface CapturedProps {
  items: { id: string; title: string; dueDate?: string | null; submitted?: boolean | null }[]
  loading: boolean
  error: string
  selectedId: string | null
  answerUrl: string
  submittingId: string | null
  submitError: string
  onSelect: (id: string) => void
  onChangeAnswer: (v: string) => void
  onSubmit: (id: string) => void
  onBack: () => void
}

const mocks = vi.hoisted(() => ({
  captured: null as CapturedProps | null,
  allow: true,
  calls: 0,
  posts: [] as { url: string; body: string }[],
}))

vi.mock('next-intl', () => ({ useTranslations: () => (key: string) => key }))
vi.mock('next/navigation', () => ({
  useParams: () => ({ id: 'C7' }),
  useRouter: () => ({ push: vi.fn(), back: vi.fn() }),
}))
vi.mock('@/hooks/use-auth-gate', () => ({ useAuthGate: () => ({ allow: mocks.allow }) }))
vi.mock('@/hooks/use-theme', () => ({ useTheme: () => ({ resolvedTheme: 'light' }) }))

vi.mock('@/lib/api', () => ({
  apiOrThrow: (url: string, init?: { method?: string; body?: string }) => {
    mocks.calls += 1
    if (init?.method === 'POST') {
      mocks.posts.push({ url, body: init.body ?? '' })
      return Promise.resolve({ ok: true })
    }
    return Promise.resolve({
      list: [{ id: 'H1', title: '第一次作业', deadline: '2026-12-20T10:00:00.000Z', status: 'notSubmitted' }],
    })
  },
}))

vi.mock('@ihui/rn-app/pilot', () => ({
  CourseHomeworkScreen: (props: CapturedProps) => {
    mocks.captured = props
    return React.createElement('div', { 'data-testid': 'course-homework-screen' })
  },
}))

function renderPage() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })
  return render(
    React.createElement(QueryClientProvider, { client: qc }, React.createElement(CourseHomeworkPage)),
  )
}

function lastProps(): CapturedProps {
  if (!mocks.captured) throw new Error('页面没有渲染 CourseHomeworkScreen —— 共享屏被绕开了')
  return mocks.captured
}

afterEach(cleanup)
beforeEach(() => {
  mocks.captured = null
  mocks.allow = true
  mocks.calls = 0
  mocks.posts = []
})

describe('课程作业页 × CourseHomeworkScreen 装配', () => {
  it('未登录不发请求;登录后 deadline 归一成 dueDate', async () => {
    mocks.allow = false
    renderPage()
    await waitFor(() => expect(lastProps()).not.toBeNull())
    expect(mocks.calls).toBe(0)

    cleanup()
    mocks.allow = true
    renderPage()
    await waitFor(() => expect(lastProps().items.length).toBe(1))
    expect(lastProps().items[0]?.title).toBe('第一次作业')
    expect(lastProps().items[0]?.dueDate).toBe('2026-12-20T10:00:00.000Z')
    expect(lastProps().items[0]?.submitted).toBe(false)
  })

  it('空作答链接只报 urlRequired,不发请求', async () => {
    renderPage()
    await waitFor(() => expect(lastProps().items.length).toBe(1))
    act(() => lastProps().onChangeAnswer('   '))
    act(() => lastProps().onSubmit('H1'))
    await waitFor(() => expect(lastProps().submitError).toBe('learnHomework.urlRequired'))
    expect(mocks.posts.length).toBe(0)
  })

  it('有链接时提交 body 是 {url}', async () => {
    renderPage()
    await waitFor(() => expect(lastProps().items.length).toBe(1))
    act(() => lastProps().onChangeAnswer('https://pan.example/hw1'))
    await waitFor(() => expect(lastProps().answerUrl).toBe('https://pan.example/hw1'))
    act(() => lastProps().onSubmit('H1'))
    await waitFor(() => expect(mocks.posts.length).toBe(1))
    expect(mocks.posts[0]?.url).toBe('/api/learn/C7/homework/H1/submit')
    expect(JSON.parse(mocks.posts[0]?.body ?? '{}')).toEqual({ url: 'https://pan.example/hw1' })
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
