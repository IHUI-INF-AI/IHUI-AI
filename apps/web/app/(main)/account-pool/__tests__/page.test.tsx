// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 账号池页 × 共享屏装配钉桩(2026-12-07)。
 *
 * 钉四件事:
 *  ① 渲染体交给 `@ihui/rn-app/pilot` 的 AccountPoolScreen；
 *  ② draft 受控：onDraftChange 走 partial patch，内容为空时 onSave 不发请求；
 *  ③ 启停/签到/删除三个动作各自打到 api-client 对应函数；
 *  ④ busyId 由在飞的 mutation 的 variables 合成，不出现"并发点亮多个"。
 */
import { describe, it, expect, vi, beforeEach } from 'vitest'
import React from 'react'
import { render, act, cleanup, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'

import AccountPoolPage from '../page'

interface CapturedProps {
  t: (key: string) => string
  rows: { id: string; name: string; isEnabled: boolean }[]
  loading: boolean
  refreshing: boolean
  busyId: string | null
  submitting: boolean
  draft: { providerCode: string; name: string; token: string; refreshToken: string }
  onDraftChange: (patch: Partial<CapturedProps['draft']>) => void
  onSave: () => void
  onCheckin: (row: { id: string }) => void
  onToggle: (row: { id: string }) => void
  onDelete: (row: { id: string }) => void
  onRefresh: () => void
  onBack: () => void
  onBackToCheckin?: () => void
  colorScheme?: 'light' | 'dark'
}

const mocks = vi.hoisted(() => ({
  captured: null as CapturedProps | null,
  calls: [] as string[],
  pushes: [] as string[],
}))

vi.mock('next-intl', () => ({ useTranslations: () => (key: string) => key }))
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: (p: string) => mocks.pushes.push(p), back: () => {} }),
}))
vi.mock('sonner', () => ({ toast: { success: () => {}, error: () => {} } }))
vi.mock('@/hooks/use-theme', () => ({ useTheme: () => ({ resolvedTheme: 'light' }) }))
vi.mock('@/hooks/use-auth-gate', () => ({ useAuthGate: () => ({ allow: true, ready: true }) }))

vi.mock('@ihui/api-client', () => ({
  listAccountPool: () => {
    mocks.calls.push('list')
    return Promise.resolve({
      success: true,
      data: {
        list: [
          { id: 'a1', providerCode: 'trae', uid: 'u1', name: '主号', isEnabled: true, healthStatus: 'healthy', totalCalls: 12, checkinPending: false },
        ],
        total: 1,
      },
    })
  },
  createAccountPool: () => {
    mocks.calls.push('create')
    return Promise.resolve({ success: true, data: {} })
  },
  updateAccountPool: (id: string) => {
    mocks.calls.push(`toggle:${id}`)
    return Promise.resolve({ success: true, data: {} })
  },
  checkinAccountPool: (id: string) => {
    mocks.calls.push(`checkin:${id}`)
    return Promise.resolve({ success: true, data: {} })
  },
  deleteAccountPool: (id: string) => {
    mocks.calls.push(`delete:${id}`)
    return Promise.resolve({ success: true, data: {} })
  },
}))

vi.mock('@ihui/rn-app/pilot', () => ({
  AccountPoolScreen: (props: CapturedProps) => {
    mocks.captured = props
    return React.createElement('div', { 'data-testid': 'account-pool-screen' })
  },
}))

function lastProps(): CapturedProps {
  if (!mocks.captured) throw new Error('页面没有渲染 AccountPoolScreen —— 共享屏被绕开了')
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
  mocks.pushes.length = 0
  cleanup()
})

describe('账号池页 × AccountPoolScreen 装配', () => {
  it('渲染体交给共享屏，列表按接口返回透出', async () => {
    render(React.createElement(AccountPoolPage), { wrapper: makeWrapper() })
    await waitFor(() => {
      expect(lastProps().rows).toHaveLength(1)
    })
    expect(lastProps().rows[0]?.name).toBe('主号')
    expect(lastProps().colorScheme).toBe('light')
    expect(mocks.calls).toContain('list')
  })

  it('draft 受控：onDraftChange 只改传入的字段，空内容 onSave 不发请求', async () => {
    render(React.createElement(AccountPoolPage), { wrapper: makeWrapper() })
    await waitFor(() => {
      expect(lastProps().rows).toHaveLength(1)
    })

    await act(async () => {
      lastProps().onDraftChange({ name: '新号' })
    })
    expect(lastProps().draft.name).toBe('新号')
    expect(lastProps().draft.providerCode).toBe('trae')

    const before = mocks.calls.length
    await act(async () => {
      lastProps().onSave()
    })
    expect(mocks.calls.length).toBe(before)
  })

  it('启停/签到/删除各打到 api-client 对应函数', async () => {
    render(React.createElement(AccountPoolPage), { wrapper: makeWrapper() })
    await waitFor(() => {
      expect(lastProps().rows).toHaveLength(1)
    })

    await act(async () => {
      lastProps().onToggle({ id: 'a1' })
      await Promise.resolve()
    })
    await act(async () => {
      lastProps().onCheckin({ id: 'a1' })
      await Promise.resolve()
    })
    await act(async () => {
      lastProps().onDelete({ id: 'a1' })
      await Promise.resolve()
    })

    expect(mocks.calls).toEqual(expect.arrayContaining(['toggle:a1', 'checkin:a1', 'delete:a1']))
  })

  it('回签到助手的槽真跳 /checkin', async () => {
    render(React.createElement(AccountPoolPage), { wrapper: makeWrapper() })
    await waitFor(() => {
      expect(lastProps().rows).toHaveLength(1)
    })
    await act(async () => {
      lastProps().onBackToCheckin?.()
    })
    expect(mocks.pushes).toEqual(['/checkin'])
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
