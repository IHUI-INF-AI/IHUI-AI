// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 「我的考试记录」页取数路径钉桩(2026-12-13 接替旧 user/exam 两测试)。
 *
 * 为什么在这里而不是 user/exam:
 *   `app/(main)/user/exam/page.tsx` 已收为重定向壳(`redirect('/member/exam/record')`),
 *   它原来那两个测试(exam-history.test.tsx / page.test.tsx)测的是「web 引用共享屏
 *   ExamHistoryScreen」的旧架构 —— 页面换成独立实现后,那些断言既无生产路径可依,
 *   也因 `redirect()` 返回 never 而让 `createElement(Page)` 在类型上不可渲染。
 *   共享屏本身仍是活资产(RN 端 `mobile-rn/src/screens/ExamHistoryScreen.tsx` 在用),
 *   故只退役 web 侧测试,不删共享屏。
 *
 * 只钉一条,因为它才是那次事故的形状:
 *   旧实现曾请求 `/api/exams?userId=…` —— 该路径在后端零注册(页面恒空),
 *   且把鉴权当查询参数传(后端走 `request.userId!`,查询串里的 userId 被 zod 剥掉)。
 *   现实现必须走共享 `getMyRecords`(端点 `/api/exam/records`),且**不带** userId。
 *
 * 其余字段映射断言(标题回退、字符串分数、status 三档、链接用卷 id)按当前新页面
 * 实现口径已不同(自绘表格 + `examTitle ?? examId.slice(0,8)`),不在此复刻旧断言。
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import React from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, waitFor, cleanup, screen, fireEvent } from '@testing-library/react'

const { getMyRecordsMock, authState } = vi.hoisted(() => ({
  getMyRecordsMock: vi.fn(),
  authState: { ready: true, allow: true },
}))

vi.mock('@ihui/api-client', () => ({
  getMyRecords: getMyRecordsMock,
  getResult: vi.fn().mockResolvedValue({ success: false, error: 'not-used' }),
}))

// next-intl:键名直出,断言不依赖词包内容
vi.mock('next-intl', () => ({
  useTranslations: () => (key: string) => key,
  useLocale: () => 'zh-CN',
}))

// 鉴权门默认直通，单测可切换 ready/allow 验证三态
vi.mock('@/hooks/use-auth-gate', () => ({ useAuthGate: () => authState }))

// 基座与页壳替身:避免把 Radix Dialog 的完整环境拖进本测
vi.mock('@ihui/ui-react', () => ({
  Button: ({ children, ...rest }: { children?: React.ReactNode }) => (
    <button {...rest}>{children}</button>
  ),
  Dialog: ({ children }: { children?: React.ReactNode }) => <div>{children}</div>,
  DialogContent: ({ children }: { children?: React.ReactNode }) => <div>{children}</div>,
  DialogHeader: ({ children }: { children?: React.ReactNode }) => <div>{children}</div>,
  DialogTitle: ({ children }: { children?: React.ReactNode }) => <div>{children}</div>,
}))
vi.mock('@/components/common', () => ({
  PageShell: ({ children }: { children?: React.ReactNode }) => <div>{children}</div>,
  ListPager: () => null,
  AuthGatePrompt: ({ message }: { message: string }) => (
    <div data-testid="auth-gate">{message}</div>
  ),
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
vi.mock('@/components/ai/ai-assist', () => ({ AiAlert: () => null }))
vi.mock('lucide-react', () => ({
  Loader2: () => null,
  Award: () => null,
  FileText: () => null,
  CheckCircle: () => null,
  XCircle: () => null,
}))

import MemberExamRecordPage from '../page'

describe('我的考试记录页 · 取数路径', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    authState.ready = true
    authState.allow = true
    getMyRecordsMock.mockResolvedValue({
      success: true,
      status: 200,
      data: { list: [], total: 0 },
    })
  })
  afterEach(() => cleanup())

  it('走共享 getMyRecords(端点 /api/exam/records,不是零注册的 /api/exams)', async () => {
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    render(
      <QueryClientProvider client={qc}>
        <MemberExamRecordPage />
      </QueryClientProvider>,
    )
    await waitFor(() => expect(getMyRecordsMock).toHaveBeenCalledTimes(1))
  })

  it('不把鉴权当查询参数传(后端走 request.userId!,查询串带 userId 是越权隐患)', async () => {
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    render(
      <QueryClientProvider client={qc}>
        <MemberExamRecordPage />
      </QueryClientProvider>,
    )
    await waitFor(() => expect(getMyRecordsMock).toHaveBeenCalledTimes(1))
    expect(JSON.stringify(getMyRecordsMock.mock.calls[0]?.[0] ?? {})).not.toContain('userId')
  })

  it('冷启动确认期间显示校验登录态，不请求也不误显空态', () => {
    authState.ready = false
    authState.allow = false
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    render(
      <QueryClientProvider client={qc}>
        <MemberExamRecordPage />
      </QueryClientProvider>,
    )
    expect(screen.getByText('checkingAuth')).toBeTruthy()
    expect(getMyRecordsMock).not.toHaveBeenCalled()
  })

  it('未登录显示登录引导且不发请求', () => {
    authState.allow = false
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    render(
      <QueryClientProvider client={qc}>
        <MemberExamRecordPage />
      </QueryClientProvider>,
    )
    expect(screen.getByTestId('auth-gate').textContent).toBe('loginRequired')
    expect(getMyRecordsMock).not.toHaveBeenCalled()
  })

  it('查询失败显示错误态并可重试，不把失败伪装成空态', async () => {
    getMyRecordsMock.mockResolvedValueOnce({ success: false, error: 'boom', status: 500 })
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    render(
      <QueryClientProvider client={qc}>
        <MemberExamRecordPage />
      </QueryClientProvider>,
    )
    const err = await screen.findByTestId('error-state')
    expect(err.textContent).toContain('loadFailed')
    getMyRecordsMock.mockResolvedValueOnce({
      success: true,
      status: 200,
      data: { list: [], total: 0 },
    })
    fireEvent.click(screen.getByText('retry'))
    await waitFor(() => expect(getMyRecordsMock).toHaveBeenCalledTimes(2))
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
