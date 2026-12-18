// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 直播讲师详情页 × 共享屏装配钉桩(2026-12-06)。
 *
 * 钉三件事:
 *  ① 挂载分别取讲师本体与频道课程,两段状态各归各的 props(不让课程慢拖白整页);
 *  ② 404 归一成「讲师不存在」:lecturer=null 且 error=''(不冒充可重试失败);
 *  ③ 点课程卡按频道 id 跳 /live/:id。
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import React from 'react'
import { render, cleanup, waitFor, act } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'

import LecturerDetailPageClient from '../PageClient'

interface CapturedProps {
  lecturer: { id: string; name: string } | null
  channels: { id: string; title: string }[]
  loading: boolean
  channelsLoading: boolean
  error: string
  channelsError: string
  onBack: () => void
  onRetry: () => void
  onRetryChannels: () => void
  onOpenChannel: (item: { id: string }) => void
}

const mocks = vi.hoisted(() => ({
  captured: null as CapturedProps | null,
  pushes: [] as string[],
  notFound: false,
}))

vi.mock('next-intl', () => ({ useTranslations: () => (key: string) => key }))
vi.mock('next/navigation', () => ({
  useParams: () => ({ id: 'L1' }),
  useRouter: () => ({ push: (u: string) => mocks.pushes.push(u), back: vi.fn() }),
}))

vi.mock('@/lib/api', () => ({
  apiOrThrow: (url: string) => {
    if (url.startsWith('/api/live/lecturers/')) {
      if (mocks.notFound) {
        const err = Object.assign(new Error('讲师不存在'), { status: 404 })
        return Promise.reject(err)
      }
      return Promise.resolve({
        lecturer: { id: 'L1', name: '王老师', avatar: null, title: '高级讲师', intro: null },
      })
    }
    return Promise.resolve({
      list: [{ id: 'C1', title: '公开课', coverImage: null, lecturerName: '王老师', isLive: true, viewCount: 42, intro: null }],
      total: 1,
      page: 1,
      pageSize: 20,
    })
  },
}))

vi.mock('@ihui/rn-app/pilot', () => ({
  LecturerProfileScreen: (props: CapturedProps) => {
    mocks.captured = props
    return React.createElement('div', { 'data-testid': 'lecturer-profile-screen' })
  },
}))

function renderPage() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    React.createElement(QueryClientProvider, { client: qc }, React.createElement(LecturerDetailPageClient)),
  )
}

function lastProps(): CapturedProps {
  if (!mocks.captured) throw new Error('页面没有渲染 LecturerProfileScreen —— 共享屏被绕开了')
  return mocks.captured
}

afterEach(cleanup)
beforeEach(() => {
  mocks.captured = null
  mocks.pushes = []
  mocks.notFound = false
})

describe('直播讲师详情页 × LecturerProfileScreen 装配', () => {
  it('两段取数分别进讲师与频道 props', async () => {
    const { getByTestId } = renderPage()
    expect(getByTestId('lecturer-profile-screen')).toBeTruthy()
    await waitFor(() => expect(lastProps().lecturer?.name).toBe('王老师'))
    await waitFor(() => expect(lastProps().channels.length).toBe(1))
    expect(lastProps().channels[0]?.title).toBe('公开课')
    expect(lastProps().error).toBe('')
    expect(lastProps().channelsError).toBe('')
    expect(lastProps().loading).toBe(false)
  })

  it('404 归一成「讲师不存在」而非可重试错误', async () => {
    mocks.notFound = true
    renderPage()
    await waitFor(() => expect(lastProps().loading).toBe(false))
    expect(lastProps().lecturer).toBeNull()
    expect(lastProps().error).toBe('')
  })

  it('点课程卡按频道 id 跳直播页', async () => {
    renderPage()
    await waitFor(() => expect(lastProps().channels.length).toBe(1))
    act(() => lastProps().onOpenChannel({ id: 'C1' }))
    expect(mocks.pushes).toEqual(['/live/C1'])
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
