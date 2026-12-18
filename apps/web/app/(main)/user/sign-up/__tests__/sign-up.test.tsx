// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 我的报名 × 共享屏装配钉桩(2026-12-06)。
 *
 * 钉三件事:
 *  ① 渲染体交给 `@ihui/rn-app/pilot` 的 SignUpScreen,行模型逐字段映射(含未知状态落 draft);
 *  ② 三个词条槽(标题/加载/空态)走 Web 自己的 user.sign-up 命名空间;
 *  ③ 日期按 locale 格式化,类型原文透传。
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import React from 'react'
import { render, cleanup } from '@testing-library/react'

import UserSignUpPage from '../page'

interface CapturedProps {
  t: (key: string) => string
  rows: {
    id: string
    targetTitle: string
    typeText: string
    status: string
    statusText: string
    dateText: string
  }[]
  loading: boolean
  error: string | null
  onBack: () => void
  colorScheme?: 'light' | 'dark'
  labels?: { title?: string; loading?: string; empty?: string }
}

const mocks = vi.hoisted(() => ({
  captured: null as CapturedProps | null,
  allow: true,
}))

vi.mock('next-intl', () => ({
  useTranslations: () => (key: string) => key,
  useLocale: () => 'zh-CN',
}))

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), back: vi.fn() }),
}))

vi.mock('@/hooks/use-theme', () => ({ useTheme: () => ({ resolvedTheme: 'light' }) }))
vi.mock('@/hooks/use-auth-gate', () => ({ useAuthGate: () => ({ allow: mocks.allow }) }))
vi.mock('@/stores/auth', () => ({
  useAuthStore: (sel: (s: { user: { id: string } }) => unknown) => sel({ user: { id: 'u1' } }),
}))

vi.mock('@/lib/api', () => ({
  fetchApi: () =>
    Promise.resolve({
      success: true,
      data: {
        list: [
          {
            id: 's1',
            targetTitle: '短视频实战课',
            targetType: 'lesson',
            status: 'published',
            createdAt: '2026-12-01T10:00:00Z',
          },
          {
            id: 's2',
            targetTitle: '期末测验',
            targetType: 'exam',
            status: 'weird-status',
            createdAt: '2026-11-20T08:00:00Z',
          },
        ],
      },
    }),
}))

vi.mock('@tanstack/react-query', () => ({
  useQuery: () => ({
    data: [
      {
        id: 's1',
        targetTitle: '短视频实战课',
        targetType: 'lesson',
        status: 'published',
        createdAt: '2026-12-01T10:00:00Z',
      },
      {
        id: 's2',
        targetTitle: '期末测验',
        targetType: 'exam',
        status: 'weird-status',
        createdAt: '2026-11-20T08:00:00Z',
      },
    ],
    isLoading: false,
  }),
}))

vi.mock('@ihui/rn-app/pilot', () => ({
  SignUpScreen: (props: CapturedProps) => {
    mocks.captured = props
    return React.createElement('div', { 'data-testid': 'signup-screen' })
  },
}))

function lastProps(): CapturedProps {
  if (!mocks.captured) throw new Error('页面没有渲染 SignUpScreen —— 共享屏被绕开了')
  return mocks.captured
}

afterEach(cleanup)

beforeEach(() => {
  mocks.captured = null
  mocks.allow = true
})

describe('我的报名 × SignUpScreen 装配', () => {
  it('渲染体交给共享屏,行模型逐字段映射', () => {
    const { getByTestId } = render(React.createElement(UserSignUpPage))
    expect(getByTestId('signup-screen')).toBeTruthy()
    const rows = lastProps().rows
    expect(rows).toHaveLength(2)
    const first = rows[0]
    if (!first) throw new Error('missing first row')
    expect(first).toMatchObject({
      id: 's1',
      targetTitle: '短视频实战课',
      typeText: 'lesson',
      status: 'published',
      statusText: 'statusPublished',
    })
    expect(first.dateText).toContain('2026')
  })

  it('未知状态落 unknown,状态文案回退原文', () => {
    render(React.createElement(UserSignUpPage))
    const row = lastProps().rows[1]
    if (!row) throw new Error('missing second row')
    expect(row.status).toBe('unknown')
    expect(row.statusText).toBe('weird-status')
  })

  it('三个词条槽全部注入,渲染交给共享屏', () => {
    render(React.createElement(UserSignUpPage))
    const props = lastProps()
    expect(props.labels?.title).toBe('title')
    expect(props.labels?.loading).toBe('loading')
    expect(props.labels?.empty).toBe('empty')
    expect(props.loading).toBe(false)
    expect(props.colorScheme).toBe('light')
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
