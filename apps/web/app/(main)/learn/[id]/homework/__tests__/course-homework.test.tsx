import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, cleanup, waitFor, fireEvent, screen } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'

import CourseHomeworkPage from '../PageClient'

const mocks = vi.hoisted(() => ({
  allow: true,
  listCalls: 0,
  posts: [] as { url: string; body: string }[],
}))

vi.mock('next-intl', () => ({
  useTranslations: (ns?: string) => (key: string) => (ns ? `${ns}.${key}` : key),
  useLocale: () => 'zh-CN',
}))
vi.mock('next/navigation', () => ({
  useParams: () => ({ id: 'C7' }),
  useRouter: () => ({ push: vi.fn(), back: vi.fn() }),
}))
vi.mock('@/hooks/use-auth-gate', () => ({ useAuthGate: () => ({ allow: mocks.allow }) }))
vi.mock('@/components/common', () => ({
  AuthGatePrompt: () => <div data-testid="auth-gate" />,
}))
vi.mock('@/lib/api', () => ({
  apiOrThrow: (url: string, init?: { method?: string; body?: string }) => {
    if (init?.method === 'POST') {
      mocks.posts.push({ url, body: init.body ?? '' })
      return Promise.resolve({ ok: true })
    }
    mocks.listCalls += 1
    return Promise.resolve({
      list: [
        {
          id: 'H1',
          title: '第一次作业',
          deadline: '2026-12-20T10:00:00.000Z',
          status: 'notSubmitted',
        },
      ],
    })
  },
}))

function renderPage() {
  const qc = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  })
  return render(
    <QueryClientProvider client={qc}>
      <CourseHomeworkPage />
    </QueryClientProvider>,
  )
}

afterEach(cleanup)
beforeEach(() => {
  mocks.allow = true
  mocks.listCalls = 0
  mocks.posts = []
})

describe('课程作业页', () => {
  it('未登录不发请求，登录后展示作业列表', async () => {
    mocks.allow = false
    renderPage()
    await waitFor(() => expect(screen.getByTestId('auth-gate')).toBeTruthy())
    expect(mocks.listCalls).toBe(0)

    cleanup()
    mocks.allow = true
    renderPage()
    await waitFor(() => expect(screen.getByText('第一次作业')).toBeTruthy())
    expect(mocks.listCalls).toBe(1)
    expect(screen.getByText('learnHomeworkPage.status.notSubmitted')).toBeTruthy()
  })

  it('作答链接为空时只报 urlRequired，不发提交请求', async () => {
    renderPage()
    await waitFor(() => expect(screen.getByText('第一次作业')).toBeTruthy())

    fireEvent.click(screen.getByText('learnHomework.answerAction'))
    const input = await screen.findByLabelText('learnHomework.answerLabel')
    fireEvent.change(input, { target: { value: '   ' } })
    fireEvent.click(screen.getByText('learnHomework.submit'))

    expect(await screen.findByText('learnHomework.urlRequired')).toBeTruthy()
    expect(mocks.posts).toHaveLength(0)
  })

  it('填写链接后提交 JSON {url} 到对应作业端点', async () => {
    renderPage()
    await waitFor(() => expect(screen.getByText('第一次作业')).toBeTruthy())

    fireEvent.click(screen.getByText('learnHomework.answerAction'))
    fireEvent.change(await screen.findByLabelText('learnHomework.answerLabel'), {
      target: { value: ' https://pan.example/hw1 ' },
    })
    fireEvent.click(screen.getByText('learnHomework.submit'))

    await waitFor(() => expect(mocks.posts).toHaveLength(1))
    expect(mocks.posts[0]?.url).toBe('/api/learn/C7/homework/H1/submit')
    expect(JSON.parse(mocks.posts[0]?.body ?? '{}')).toEqual({
      url: 'https://pan.example/hw1',
    })
  })
})
