// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 教育学习面板 × 共享屏装配钉桩(2026-12-07)。
 *
 * 钉四件事:
 *  ① 渲染体交给 `@ihui/rn-app/pilot` 的 EduDashboardScreen；
 *  ② 接口数据到屏 props 的映射（recentCourses 的 lastLearnAt 必填兜底为空串）；
 *  ③ onPressCourse / onPressViewAll 真跳本端路由；
 *  ④ 未登录时把登录文案塞进 error 槽、不发请求。
 */
import { describe, it, expect, vi, beforeEach } from 'vitest'
import React from 'react'
import { render, act, cleanup, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'

import EduDashboardPage from '../page'

interface EduRecentCourse {
  id: string
  title: string
  progress: number
  lastLearnAt: string
}

interface CapturedProps {
  t: (key: string) => string
  data: {
    studyHours: number
    totalCourses: number
    recentCourses: EduRecentCourse[]
  } | null
  loading: boolean
  error: string
  onRetry: () => void
  onBack: () => void
  onPressCourse?: (id: string) => void
  onPressViewAll?: () => void
  colorScheme?: 'light' | 'dark'
}

const mocks = vi.hoisted(() => ({
  captured: null as CapturedProps | null,
  pushes: [] as string[],
  apiCalls: [] as string[],
  allow: true,
}))

vi.mock('next-intl', () => ({
  useTranslations: () => (key: string) => key,
}))

vi.mock('next/navigation', () => ({
  useRouter: () => ({
    push: (p: string) => mocks.pushes.push(p),
    back: () => {},
  }),
}))

vi.mock('@/hooks/use-theme', () => ({ useTheme: () => ({ resolvedTheme: 'light' }) }))

vi.mock('@/hooks/use-auth-gate', () => ({
  useAuthGate: () => ({ allow: mocks.allow, ready: true }),
}))

vi.mock('@/lib/api', () => ({
  apiOrThrow: (url: string) => {
    mocks.apiCalls.push(url)
    return Promise.resolve({
      studyHours: 12,
      totalCourses: 8,
      completedCourses: 3,
      inProgressCourses: 2,
      avgProgress: 45,
      totalExams: 5,
      passedExams: 4,
      totalCerts: 2,
      recentCourses: [
        { id: 'c1', title: '课程一', progress: 30, lastLearnAt: undefined },
        { id: 'c2', title: '课程二', progress: 80, lastLearnAt: '2026-12-01T10:00:00Z' },
      ],
    })
  },
}))

vi.mock('@ihui/rn-app/pilot', () => ({
  EduDashboardScreen: (props: CapturedProps) => {
    mocks.captured = props
    return React.createElement('div', { 'data-testid': 'edu-dashboard-screen' })
  },
}))

function lastProps(): CapturedProps {
  if (!mocks.captured) throw new Error('页面没有渲染 EduDashboardScreen —— 共享屏被绕开了')
  return mocks.captured
}

function makeWrapper() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  function Wrapper({ children }: { children: React.ReactNode }) {
    return React.createElement(QueryClientProvider, { client: qc }, children)
  }
  return Wrapper
}

beforeEach(() => {
  mocks.captured = null
  mocks.pushes.length = 0
  mocks.apiCalls.length = 0
  mocks.allow = true
  cleanup()
})

describe('教育学习面板 × EduDashboardScreen 装配', () => {
  it('渲染体交给共享屏，接口数据按屏契约映射（lastLearnAt 缺失兜底空串）', async () => {
    render(React.createElement(EduDashboardPage), { wrapper: makeWrapper() })
    expect(mocks.apiCalls).toEqual(['/api/edu/dashboard'])

    await waitFor(() => {
      expect(lastProps().data?.studyHours).toBe(12)
    })

    const props = lastProps()
    expect(props.colorScheme).toBe('light')
    expect(props.data?.studyHours).toBe(12)
    expect(props.data?.recentCourses).toHaveLength(2)
    expect(props.data?.recentCourses[0]?.lastLearnAt).toBe('')
    expect(props.data?.recentCourses[1]?.lastLearnAt).toBe('2026-12-01T10:00:00Z')
  })

  it('课程下钻与查看全部真跳本端路由', async () => {
    render(React.createElement(EduDashboardPage), { wrapper: makeWrapper() })
    await act(async () => {
      await Promise.resolve()
    })

    await act(async () => {
      lastProps().onPressCourse?.('c1')
      lastProps().onPressViewAll?.()
    })
    expect(mocks.pushes).toEqual(['/edu/courses/c1', '/edu/courses'])
  })

  it('未登录时不发请求，并把登录文案塞进 error 槽', async () => {
    mocks.allow = false
    render(React.createElement(EduDashboardPage), { wrapper: makeWrapper() })
    await act(async () => {
      await Promise.resolve()
    })

    expect(mocks.apiCalls).toEqual([])
    expect(lastProps().error).toBe('loginRequired')
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
