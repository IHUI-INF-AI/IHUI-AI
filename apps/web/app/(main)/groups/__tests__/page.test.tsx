// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 群组页 × 共享屏装配钉桩(2026-12-07)。
 *
 * 钉四件事:
 *  ① 渲染体交给 `@ihui/rn-app/pilot` 的 GroupsScreen；
 *  ② Group 行按屏契约映射（description/ownerId 的 null 兜底）；
 *  ③ 四个动作真打到 /api/groups 的正确方法上；
 *  ④ onConfirm 走本端 confirmDialog，不弹原生窗。
 */
import { describe, it, expect, vi, beforeEach } from 'vitest'
import React from 'react'
import { render, act, cleanup, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'

import GroupsPage from '../page'

interface CapturedProps {
  t: (key: string) => string
  groups: { id: string; name: string; description?: string | null; memberCount: number }[]
  loading: boolean
  error?: string | null
  currentUserId?: string | null
  formatDate: (iso: string) => string
  onRefresh?: () => void | Promise<void>
  onCreate: (v: { name: string; description: string }) => Promise<void>
  onUpdate: (id: string, v: { name: string; description: string }) => Promise<void>
  onDelete: (id: string) => Promise<void>
  onAddMember: (id: string, userId: string) => Promise<void>
  onConfirm: (o: { title: string; message: string }) => Promise<boolean>
  colorScheme?: 'light' | 'dark'
}

const mocks = vi.hoisted(() => ({
  captured: null as CapturedProps | null,
  calls: [] as { url: string; method: string }[],
  confirmArgs: [] as { title?: string; content?: React.ReactNode }[],
  confirmAnswer: true,
}))

vi.mock('next-intl', () => ({
  useTranslations: () => (key: string) => key,
  useLocale: () => 'zh-CN',
}))

vi.mock('@/hooks/use-theme', () => ({ useTheme: () => ({ resolvedTheme: 'light' }) }))
vi.mock('@/hooks/use-auth-gate', () => ({ useAuthGate: () => ({ allow: true, ready: true }) }))
vi.mock('@/stores/auth', () => ({
  useAuthStore: (sel: (s: { user?: { id: string } }) => unknown) => sel({ user: { id: 'u1' } }),
}))

vi.mock('@/lib/api', () => ({
  apiOrThrow: (url: string, init?: RequestInit) => {
    mocks.calls.push({ url, method: init?.method ?? 'GET' })
    if (url === '/api/groups') {
      return Promise.resolve({
        list: [{ id: 'g1', name: '甲组', type: 'team', description: null, ownerId: null, memberCount: 3, status: 'active', createdAt: '2026-12-01T00:00:00Z', updatedAt: '2026-12-01T00:00:00Z' }],
      })
    }
    return Promise.resolve({ ok: true, group: {} })
  },
}))

vi.mock('@/components/feedback', () => ({
  confirmDialog: (args: { title?: string; content?: React.ReactNode }) => {
    mocks.confirmArgs.push(args)
    return Promise.resolve(mocks.confirmAnswer)
  },
}))

vi.mock('@ihui/rn-app/pilot', () => ({
  GroupsScreen: (props: CapturedProps) => {
    mocks.captured = props
    return React.createElement('div', { 'data-testid': 'groups-screen' })
  },
}))

function lastProps(): CapturedProps {
  if (!mocks.captured) throw new Error('页面没有渲染 GroupsScreen —— 共享屏被绕开了')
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
  mocks.calls.length = 0
  mocks.confirmArgs.length = 0
  mocks.confirmAnswer = true
  cleanup()
})

describe('群组页 × GroupsScreen 装配', () => {
  it('渲染体交给共享屏，Group 行按契约映射且 null 字段兜底', async () => {
    render(React.createElement(GroupsPage), { wrapper: makeWrapper() })
    await waitFor(() => {
      expect(lastProps().groups).toHaveLength(1)
    })
    const row = lastProps().groups[0]!
    expect(row.name).toBe('甲组')
    expect(row.description).toBeNull()
    expect(lastProps().currentUserId).toBe('u1')
    expect(lastProps().colorScheme).toBe('light')
  })

  it('四个动作打到 /api/groups 的正确方法上', async () => {
    render(React.createElement(GroupsPage), { wrapper: makeWrapper() })
    await waitFor(() => {
      expect(lastProps().groups).toHaveLength(1)
    })

    await act(async () => {
      await lastProps().onCreate({ name: '乙组', description: '' })
      await lastProps().onUpdate('g1', { name: '甲组改', description: 'x' })
      await lastProps().onDelete('g1')
      await lastProps().onAddMember('g1', 'u2')
    })

    expect(mocks.calls).toEqual(
      expect.arrayContaining([
        { url: '/api/groups', method: 'POST' },
        { url: '/api/groups/g1', method: 'PATCH' },
        { url: '/api/groups/g1', method: 'DELETE' },
        { url: '/api/groups/g1/members', method: 'POST' },
      ]),
    )
  })

  it('onConfirm 走本端 confirmDialog 而不是原生窗', async () => {
    render(React.createElement(GroupsPage), { wrapper: makeWrapper() })
    await waitFor(() => {
      expect(lastProps().groups).toHaveLength(1)
    })

    let answer = false
    await act(async () => {
      answer = await lastProps().onConfirm({ title: '确认删除', message: '不可撤销' })
    })
    expect(answer).toBe(true)
    expect(mocks.confirmArgs[0]?.title).toBe('确认删除')
    expect(mocks.confirmArgs[0]?.content).toBe('不可撤销')
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
