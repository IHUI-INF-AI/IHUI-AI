// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { beforeEach, describe, expect, it, vi } from 'vitest'
import { render, waitFor } from '@testing-library/react'
import type { ReactElement } from 'react'
import type * as TanStackQuery from '@tanstack/react-query'

const captured: { props?: Record<string, unknown> } = {}
const pager = vi.hoisted(() => ({ props: undefined as Record<string, unknown> | undefined }))

vi.mock('@ihui/rn-app/features/exam/ExamScreen', () => ({
  ExamScreen: (props: Record<string, unknown>) => {
    captured.props = props
    return <div data-testid="exam-screen">screen</div>
  },
}))

vi.mock('next/navigation', () => ({
  useRouter: () => ({ back: vi.fn(), push: vi.fn(), replace: vi.fn(), refresh: vi.fn() }),
  usePathname: () => '/exam',
  useSearchParams: () => new URLSearchParams(),
}))
vi.mock('next-intl', () => ({ useTranslations: () => (k: string) => k }))
vi.mock('@/hooks/use-theme', () => ({ useTheme: () => ({ resolvedTheme: 'light' }) }))
vi.mock('@/hooks/use-auth-gate', () => ({ useAuthGate: () => ({ allow: true }) }))
vi.mock('@/components/common', () => ({
  AuthGatePrompt: ({ message }: { message: string }) => <div data-testid="gate">{message}</div>,
  ListPager: (props: Record<string, unknown>) => {
    pager.props = props
    return <div data-testid="pager" />
  },
}))

const getExams = vi.fn()
vi.mock('@ihui/api-client', async (importOriginal) => {
  const actual = await importOriginal<Record<string, unknown>>()
  return { ...actual, getExams: (...a: unknown[]) => getExams(...a) }
})

const refetch = vi.fn(async () => undefined)
vi.mock('@tanstack/react-query', async () => {
  const actual = await vi.importActual<typeof TanStackQuery>('@tanstack/react-query')
  return {
    ...actual,
    useQuery: () => ({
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
      isLoading: false,
      isRefetching: false,
      error: null,
      refetch,
    }),
  }
})

import ExamPage from '../page'

describe('考试列表（共享屏承载器）', () => {
  beforeEach(() => {
    captured.props = undefined
    pager.props = undefined
    refetch.mockClear()
  })

  it('试卷按 ExamItem 形状传下去，并显式隐藏次数行', async () => {
    render(<ExamPage />)
    await waitFor(() => expect(captured.props).toBeDefined())
    const props = captured.props as {
      items: Array<Record<string, unknown>>
      hideAttempts: boolean
      loading: boolean
    }
    expect(props.items[0]).toMatchObject({
      id: 'p1',
      title: '基础知识',
      questionCount: 20,
      totalScore: 100,
      passScore: 60,
      duration: 60,
      attemptCount: 0,
      maxAttempts: 0,
    })
    expect(props.hideAttempts).toBe(true)
    expect(props.loading).toBe(false)
  })

  it('分页按 total/20 算页数，翻页回调可下达', async () => {
    render(<ExamPage />)
    await waitFor(() => expect(captured.props).toBeDefined())
    const props = captured.props as { renderPager: () => ReactElement | null }
    render(props.renderPager() as ReactElement)
    expect(pager.props?.page).toBe(1)
    expect(pager.props?.totalPages).toBe(3)
    expect(typeof pager.props?.onNext).toBe('function')
    expect(typeof pager.props?.onPrev).toBe('function')
  })

  it('Web 没有时间窗，状态恒为进行中且不画徽章', async () => {
    render(<ExamPage />)
    await waitFor(() => expect(captured.props).toBeDefined())
    const props = captured.props as {
      getStatus: (e: unknown) => string
      renderBadge: (e: unknown) => unknown
    }
    expect(props.getStatus({})).toBe('inProgress')
    expect(props.renderBadge({})).toBeNull()
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
