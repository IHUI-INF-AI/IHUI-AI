// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​‌​​​‌‍‍​‌​‌‌​‌‌‌‍‍‌‌​​‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍‌​​​​​‌‍‍​‌‌‌‌​‌‌​⁠

import { beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import type { ReactNode } from 'react'

const { getExamsMock, authState, pager } = vi.hoisted(() => ({
  getExamsMock: vi.fn(),
  authState: { ready: true, allow: true },
  pager: { props: undefined as Record<string, unknown> | undefined },
}))

vi.mock('next/link', () => ({
  default: ({ children, href }: { children?: ReactNode; href: string }) => (
    <a href={href}>{children}</a>
  ),
}))
vi.mock('next-intl', () => ({ useTranslations: () => (k: string) => k }))
vi.mock('@/hooks/use-auth-gate', () => ({ useAuthGate: () => authState }))
vi.mock('@ihui/api-client', () => ({ getExams: getExamsMock }))
vi.mock('@ihui/ui-react', () => ({
  Button: ({ children, asChild }: { children?: ReactNode; asChild?: boolean }) =>
    asChild ? <span>{children}</span> : <button type="button">{children}</button>,
  Card: ({ children }: { children?: ReactNode }) => <div>{children}</div>,
  CardContent: ({ children }: { children?: ReactNode }) => <div>{children}</div>,
  CardHeader: ({ children }: { children?: ReactNode }) => <div>{children}</div>,
  CardTitle: ({ children }: { children?: ReactNode }) => <div>{children}</div>,
}))
vi.mock('@/components/layout', () => ({
  FeaturePageShell: ({ children }: { children?: ReactNode }) => <div>{children}</div>,
}))
vi.mock('@/components/common', () => ({
  AuthGatePrompt: ({ message }: { message: string }) => (
    <div data-testid="auth-gate">{message}</div>
  ),
  ListPager: (props: Record<string, unknown>) => {
    pager.props = props
    return <div data-testid="pager" />
  },
}))
vi.mock('@/components/common/ErrorState', () => ({
  ErrorState: ({
    message,
    onRetry,
    retryLabel,
  }: {
    message: string
    onRetry?: () => void
    retryLabel?: string
  }) => (
    <div data-testid="error-state">
      <span>{message}</span>
      {onRetry && (
        <button type="button" onClick={onRetry}>
          {retryLabel}
        </button>
      )}
    </div>
  ),
}))
vi.mock('lucide-react', () => ({
  FileCheck: () => null,
  Clock: () => null,
  ListChecks: () => null,
  Target: () => null,
  Loader2: () => null,
  ArrowRight: () => null,
}))

import ExamPage from '../page'

function renderPage() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={client}>
      <ExamPage />
    </QueryClientProvider>,
  )
}

describe('考试列表页', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    authState.ready = true
    authState.allow = true
    pager.props = undefined
    getExamsMock.mockResolvedValue({
      success: true,
      status: 200,
      data: {
        list: [
          {
            id: 'p1',
            title: '基础知识',
            description: '第一章',
            questionCount: 20,
            totalScore: 100,
            passScore: 60,
            duration: 60,
          },
        ],
        total: 41,
        page: 1,
        pageSize: 20,
      },
    })
  })

  it('已登录时拉取并渲染试卷列表与分页', async () => {
    renderPage()
    await waitFor(() => expect(getExamsMock).toHaveBeenCalledWith({ page: 1, pageSize: 20 }))
    expect(await screen.findByText('基础知识')).toBeTruthy()
    expect(pager.props?.totalPages).toBe(3)
  })

  it('翻页后按新页码重新拉取', async () => {
    renderPage()
    await waitFor(() => expect(pager.props?.onNext).toBeTypeOf('function'))
    ;(pager.props?.onNext as () => void)()
    await waitFor(() => expect(getExamsMock).toHaveBeenCalledWith({ page: 2, pageSize: 20 }))
  })

  it('冷启动确认期间显示校验登录态，不请求', () => {
    authState.ready = false
    authState.allow = false
    renderPage()
    expect(screen.getByText('checkingAuth')).toBeTruthy()
    expect(getExamsMock).not.toHaveBeenCalled()
  })

  it('未登录显示登录引导，不请求', () => {
    authState.allow = false
    renderPage()
    expect(screen.getByTestId('auth-gate').textContent).toBe('loginRequired')
    expect(getExamsMock).not.toHaveBeenCalled()
  })

  it('查询失败显示错误态并可重试', async () => {
    getExamsMock.mockResolvedValueOnce({ success: false, status: 500, error: 'boom' })
    renderPage()
    expect((await screen.findByTestId('error-state')).textContent).toContain('loadFailed')
    getExamsMock.mockResolvedValueOnce({
      success: true,
      status: 200,
      data: { list: [], total: 0, page: 1, pageSize: 20 },
    })
    fireEvent.click(screen.getByText('retry'))
    await waitFor(() => expect(getExamsMock).toHaveBeenCalledTimes(2))
    cleanup()
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​‌​​​‌‍‍​‌​‌‌​‌‌‌‍‍‌‌​​‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍‌​​‌‌‌​‍‍​‌​‌‌​‌‌​⁠
