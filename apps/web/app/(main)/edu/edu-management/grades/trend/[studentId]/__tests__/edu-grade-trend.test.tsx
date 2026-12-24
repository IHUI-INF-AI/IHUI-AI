import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'

const mocks = vi.hoisted(() => ({
  trend: vi.fn(),
  weakness: vi.fn(),
}))

vi.mock('next/navigation', () => ({
  useParams: () => ({ studentId: 'stu-1' }),
  usePathname: () => '/edu/edu-management/grades/trend/stu-1',
}))

vi.mock('next-intl', () => ({
  useTranslations: (ns?: string) => (key: string, vars?: Record<string, unknown>) => {
    const full = ns ? `${ns}.${key}` : key
    return vars ? `${full}:${JSON.stringify(vars)}` : full
  },
}))

vi.mock('@ihui/api-client', async (importOriginal) => {
  const actual = (await importOriginal()) as Record<string, unknown>
  return {
    ...actual,
    eduExamScoreTrend: (...a: unknown[]) => mocks.trend(...a),
    eduExamScoreWeakness: (...a: unknown[]) => mocks.weakness(...a),
  }
})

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
  mocks.trend.mockReset()
  mocks.weakness.mockReset()
  mocks.trend.mockResolvedValue({
    success: true,
    data: {
      list: [
        {
          id: '1',
          examName: '期中',
          subject: '数学',
          score: 88,
          totalScore: 100,
          examDate: '2026-11-01',
        },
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

describe('成绩趋势页', () => {
  it('认后端真键 weaknesses，并现算百分比与薄弱标记', async () => {
    renderPage()
    await waitFor(() => expect(screen.getByText('数学')).toBeTruthy())
    expect(screen.getByText('eduGrades.weakBadge')).toBeTruthy()
    expect(screen.getByText(/"percentage":55/)).toBeTruthy()
    expect(screen.getByText(/"count":3/)).toBeTruthy()
    expect(mocks.trend).toHaveBeenCalledWith('stu-1', { subject: undefined })
  })

  it('选科后重新请求带 subject，切回全部科目时不带 subject', async () => {
    renderPage()
    await waitFor(() => expect(screen.getByText('数学')).toBeTruthy())
    expect(mocks.trend.mock.calls[0]?.[1]).toEqual({ subject: undefined })

    const trigger = screen.getByRole('combobox')
    fireEvent.pointerDown(trigger, { button: 0, ctrlKey: false, pointerType: 'mouse' })
    fireEvent.click(trigger)
    const option = await screen.findByRole('option', { name: '数学' })
    fireEvent.click(option)

    await waitFor(() => expect(mocks.trend.mock.calls.length).toBeGreaterThan(1))
    expect(mocks.trend.mock.lastCall?.[1]).toEqual({ subject: '数学' })

    const triggerAfterSubject = await screen.findByRole('combobox')
    fireEvent.pointerDown(triggerAfterSubject, {
      button: 0,
      ctrlKey: false,
      pointerType: 'mouse',
    })
    fireEvent.click(triggerAfterSubject)
    fireEvent.click(await screen.findByRole('option', { name: 'eduGrades.allSubjects' }))
    await waitFor(() => expect(mocks.trend.mock.lastCall?.[1]).toEqual({ subject: undefined }))
  })
})
