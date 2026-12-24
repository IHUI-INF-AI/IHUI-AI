import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, cleanup, waitFor, fireEvent, screen } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'

const mocks = vi.hoisted(() => ({
  calls: [] as string[],
  mode: 'ok' as 'ok' | 'notFound' | 'network',
}))

vi.mock('next-intl', () => ({
  useTranslations: (ns?: string) => (key: string) => (ns ? `${ns}.${key}` : key),
}))
vi.mock('next/navigation', () => ({
  useParams: () => ({ id: 'L1' }),
}))
vi.mock('@/lib/api', () => ({
  apiOrThrow: (url: string) => {
    mocks.calls.push(url)
    if (url.startsWith('/api/live/lecturers/')) {
      if (mocks.mode === 'notFound') {
        const err = Object.assign(new Error('讲师不存在'), { status: 404 })
        return Promise.reject(err)
      }
      if (mocks.mode === 'network') return Promise.reject(new Error('网络不可用'))
      return Promise.resolve({
        lecturer: { id: 'L1', name: '王老师', avatar: null, title: '高级讲师', intro: null },
      })
    }
    return Promise.resolve({
      list: [
        {
          id: 'C1',
          title: '公开课',
          coverImage: null,
          lecturerName: '王老师',
          isLive: true,
          viewCount: 42,
          intro: null,
        },
      ],
      total: 1,
      page: 1,
      pageSize: 20,
    })
  },
}))

import LecturerDetailPageClient from '../PageClient'

function renderPage() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={qc}>
      <LecturerDetailPageClient />
    </QueryClientProvider>,
  )
}

afterEach(cleanup)
beforeEach(() => {
  mocks.calls.length = 0
  mocks.mode = 'ok'
})

describe('直播讲师详情页', () => {
  it('分别取讲师与频道，并展示讲师资料和课程入口', async () => {
    renderPage()
    await waitFor(() => expect(screen.getByRole('heading', { name: '王老师' })).toBeTruthy())
    await waitFor(() => expect(screen.getByText('公开课')).toBeTruthy())
    expect(screen.getByText('高级讲师')).toBeTruthy()
    expect(screen.getByText('公开课').closest('a')?.getAttribute('href')).toBe('/live/C1')
    expect(mocks.calls).toContain('/api/live/lecturers/L1')
    expect(mocks.calls).toContain('/api/live/channels?lecturerId=L1')
  })

  it('404 归一成「讲师不存在」并给出返回列表链接', async () => {
    mocks.mode = 'notFound'
    renderPage()
    await waitFor(() => expect(screen.getByText('lecturer.notFound')).toBeTruthy())
    expect(screen.getByText('lecturer.backToList').closest('a')?.getAttribute('href')).toBe(
      '/lecturers',
    )
  })

  it('网络错误不冒充不存在，展示错误文案并可重试', async () => {
    mocks.mode = 'network'
    renderPage()
    await waitFor(() => expect(screen.getByText('网络不可用')).toBeTruthy())
    expect(screen.queryByText('lecturer.notFound')).toBeNull()
    const retry = screen.getByText('common.retry')
    fireEvent.click(retry)
    await waitFor(() =>
      expect(mocks.calls.filter((u) => u === '/api/live/lecturers/L1').length).toBeGreaterThan(1),
    )
  })
})
