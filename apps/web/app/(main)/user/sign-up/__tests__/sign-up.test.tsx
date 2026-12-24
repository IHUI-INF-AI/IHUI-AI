// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 我的报名 · Web 原生页行为测试。
 *
 * 覆盖：渲染接口返回的报名行（标题 / 类型 / 状态 / 日期）、未知状态回退原文、
 * 加载与空态文案。
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import React from 'react'
import { render, cleanup, screen } from '@testing-library/react'

import UserSignUpPage from '../page'

const mocks = vi.hoisted(() => ({
  query: {
    data: [] as Array<Record<string, unknown>>,
    isLoading: false,
  },
}))

vi.mock('next-intl', () => ({
  useTranslations: () => (key: string) => key,
  useLocale: () => 'zh-CN',
}))

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), back: vi.fn() }),
}))

vi.mock('@/hooks/use-auth-gate', () => ({ useAuthGate: () => ({ ready: true, allow: true }) }))
vi.mock('@/stores/auth', () => ({
  useAuthStore: (sel: (s: { user: { id: string } }) => unknown) => sel({ user: { id: 'u1' } }),
}))

vi.mock('@tanstack/react-query', () => ({
  useQuery: () => mocks.query,
}))

afterEach(cleanup)

beforeEach(() => {
  mocks.query = {
    isLoading: false,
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
  }
})

describe('我的报名（Web 原生）', () => {
  it('渲染报名列表，逐字段展示标题、类型、状态与日期', () => {
    render(React.createElement(UserSignUpPage))

    expect(screen.getByText('短视频实战课')).toBeTruthy()
    expect(screen.getByText('lesson')).toBeTruthy()
    expect(screen.getByText('statusPublished')).toBeTruthy()
    expect(screen.getAllByText(/2026/).length).toBeGreaterThan(0)
  })

  it('未知状态回退展示原文', () => {
    render(React.createElement(UserSignUpPage))
    expect(screen.getByText('期末测验')).toBeTruthy()
    expect(screen.getByText('weird-status')).toBeTruthy()
  })

  it('加载中与空列表分别展示对应文案', () => {
    mocks.query = { data: [], isLoading: true }
    render(React.createElement(UserSignUpPage))
    expect(screen.getByText('loading')).toBeTruthy()
    cleanup()

    mocks.query = { data: [], isLoading: false }
    render(React.createElement(UserSignUpPage))
    expect(screen.getByText('empty')).toBeTruthy()
  })
})
