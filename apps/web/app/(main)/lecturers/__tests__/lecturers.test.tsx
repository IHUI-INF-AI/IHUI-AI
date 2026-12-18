// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 直播讲师列表页 × 共享屏装配钉桩(2026-12-06)。
 *
 * 钉三件事:
 *  ① 挂载取 /api/live/lecturers,列表原样交给共享屏;
 *  ② 点卡片按讲师 id 跳详情;
 *  ③ 请求失败时把错误文案交给共享屏错误态(不吞成空列表)。
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import React from 'react'
import { render, cleanup, waitFor, act } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'

import LecturersPage from '../page'

interface CapturedProps {
  t: (key: string) => string
  items: { id: string; name: string; avatar: string | null; title: string | null; intro: string | null }[]
  loading: boolean
  error: string
  onRefresh: () => void
  onSelect: (item: { id: string }) => void
  onBack: () => void
}

const mocks = vi.hoisted(() => ({
  captured: null as CapturedProps | null,
  pushes: [] as string[],
  fail: false,
}))

vi.mock('next-intl', () => ({ useTranslations: () => (key: string) => key }))
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: (u: string) => mocks.pushes.push(u), back: vi.fn() }),
}))

vi.mock('@/lib/api', () => ({
  apiOrThrow: () => {
    if (mocks.fail) return Promise.reject(new Error('网络不可用'))
    return Promise.resolve({
      list: [
        {
          id: 'L1',
          name: '王老师',
          avatar: null,
          title: '高级讲师',
          intro: '十年一线教学',
        },
      ],
    })
  },
}))

vi.mock('@ihui/rn-app/pilot', () => ({
  LiveLecturerListScreen: (props: CapturedProps) => {
    mocks.captured = props
    return React.createElement('div', { 'data-testid': 'lecturer-list-screen' })
  },
}))

function renderPage() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    React.createElement(QueryClientProvider, { client: qc }, React.createElement(LecturersPage)),
  )
}

function lastProps(): CapturedProps {
  if (!mocks.captured) throw new Error('页面没有渲染 LecturerListScreen —— 共享屏被绕开了')
  return mocks.captured
}

afterEach(cleanup)
beforeEach(() => {
  mocks.captured = null
  mocks.pushes = []
  mocks.fail = false
})

describe('直播讲师列表页 × LecturerListScreen 装配', () => {
  it('挂载取讲师列表并原样交给共享屏', async () => {
    const { getByTestId } = renderPage()
    expect(getByTestId('lecturer-list-screen')).toBeTruthy()
    await waitFor(() => expect(lastProps().items.length).toBe(1))
    expect(lastProps().items[0]?.name).toBe('王老师')
    expect(lastProps().error).toBe('')
    expect(lastProps().loading).toBe(false)
  })

  it('点卡片按讲师 id 跳详情', async () => {
    renderPage()
    await waitFor(() => expect(lastProps().items.length).toBe(1))
    act(() => lastProps().onSelect({ id: 'L1' }))
    expect(mocks.pushes).toEqual(['/lecturers/L1'])
  })

  it('请求失败时错误文案进共享屏错误态', async () => {
    mocks.fail = true
    renderPage()
    await waitFor(() => expect(lastProps().error).toBe('网络不可用'))
    expect(lastProps().items.length).toBe(0)
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
