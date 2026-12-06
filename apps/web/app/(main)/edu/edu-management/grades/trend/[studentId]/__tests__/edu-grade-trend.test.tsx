// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest'
import { cleanup, render, screen, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'

const mocks = vi.hoisted(() => ({
  captured: null as Record<string, unknown> | null,
  trend: vi.fn(),
  weakness: vi.fn(),
  push: vi.fn(),
}))

vi.mock('next/navigation', () => ({
  useParams: () => ({ studentId: 'stu-1' }),
  useRouter: () => ({ push: mocks.push, replace: vi.fn(), back: vi.fn() }),
}))

vi.mock('next-intl', () => ({
  useTranslations: () => (k: string) => k,
}))

vi.mock('@/hooks/use-theme', () => ({
  useTheme: () => ({ resolvedTheme: 'light' }),
}))

vi.mock('@ihui/api-client', () => ({
  eduExamScoreTrend: mocks.trend,
  eduExamScoreWeakness: mocks.weakness,
}))

vi.mock('@ihui/rn-app/pilot', () => ({
  EduGradeTrendScreen: (p: Record<string, unknown>) => {
    mocks.captured = p
    return (
      <div>
        <span data-testid="entries">{(p.entries as unknown[]).length}</span>
        <span data-testid="weaknesses">{(p.weaknesses as unknown[]).length}</span>
        <span data-testid="selected">{String(p.selectedSubject)}</span>
        <button type="button" onClick={() => (p.onSelectSubject as (s: string) => void)('数学')}>
          pick-subject
        </button>
      </div>
    )
  },
}))

import PageClient from '../PageClient'

function renderPage() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={client}>
      <PageClient />
    </QueryClientProvider>,
  )
}

beforeEach(() => {
  mocks.captured = null
  mocks.push.mockReset()
  mocks.trend.mockResolvedValue({
    success: true,
    data: {
      list: [
        { id: '1', examName: '期中', subject: '数学', score: 88, totalScore: 100, examDate: '2026-11-01' },
      ],
    },
  })
  mocks.weakness.mockResolvedValue({
    success: true,
    data: {
      studentId: 'stu-1',
      weaknesses: [{ subject: '数学', avgScore: 55, totalScore: 100, examCount: 3, weak: 0.4 }],
    },
  })
})

afterEach(() => {
  cleanup()
  vi.clearAllMocks()
})

describe('成绩趋势页承载器', () => {
  it('认后端真键 weaknesses,并现算 percentage / 回落 weak 判薄弱', async () => {
    renderPage()
    await waitFor(() => expect(screen.getByTestId('weaknesses').textContent).toBe('1'))
    const p = mocks.captured
    expect(p).not.toBeNull()
    const rows = p!.weaknesses as Array<Record<string, unknown>>
    expect(rows[0]).toMatchObject({ subject: '数学', percentage: 55, isWeak: true, examCount: 3 })
    expect((p!.entries as Array<Record<string, unknown>>)[0]).toMatchObject({ score: 88, totalScore: 100 })
  })

  it('未选科目时不带 subject 参数,选科后第二次请求带 subject', async () => {
    renderPage()
    await waitFor(() => expect(mocks.trend).toHaveBeenCalled())
    expect(mocks.trend.mock.calls[0]?.[1]).toEqual({ subject: undefined })

    screen.getByText('pick-subject').click()
    await waitFor(() => expect(mocks.trend.mock.calls.length).toBeGreaterThan(1))
    expect(mocks.trend.mock.lastCall?.[1]).toEqual({ subject: '数学' })
    await waitFor(() => expect(screen.getByTestId('selected').textContent).toBe('数学'))
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
