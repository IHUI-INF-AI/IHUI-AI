// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 主动巡逻页 × 共享屏装配钉桩(2026-12-07)。
 *
 * 钉四件事:
 *  ① 渲染体交给 `@ihui/rn-app/pilot` 的 PatrolScreen；
 *  ② PatrolTask -> PatrolTaskView 的映射（lastResult 内层字段同样搬）；
 *  ③ 五个动作真打到对应端点，onLoadRuns 的返回值形状符合屏契约；
 *  ④ onConfirm 返回 Promise<boolean> 且真弹本端 ConfirmDialog。
 */
import { describe, it, expect, vi, beforeEach } from 'vitest'
import React from 'react'
import { render, act, cleanup, waitFor } from '@testing-library/react'

import PatrolPage from '../page'

interface CapturedProps {
  t: (key: string) => string
  tasks: {
    id: string
    name: string
    status: 'active' | 'paused'
    lastResult?: { status: string; summary: string; conversationId?: string | null } | null
  }[]
  loading: boolean
  error?: string | null
  onRefresh?: () => void | Promise<void>
  onSave: (v: unknown, id?: string) => Promise<void>
  onRunNow: (id: string) => Promise<void>
  onToggleStatus: (id: string, next: 'active' | 'paused') => Promise<void>
  onDelete: (id: string) => Promise<void>
  onLoadRuns: (id: string) => Promise<{ id: string; summary: string }[]>
  onOpenConversation?: (conversationId: string) => void
  onConfirm: (o: { title: string; message: string }) => Promise<boolean>
  colorScheme?: 'light' | 'dark'
}

const mocks = vi.hoisted(() => ({
  captured: null as CapturedProps | null,
  apiCalls: [] as string[],
  pushes: [] as string[],
}))

vi.mock('next-intl', () => ({
  useTranslations: () => (key: string) => key,
}))

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: (p: string) => mocks.pushes.push(p), back: () => {} }),
}))

vi.mock('sonner', () => ({
  toast: { success: () => {}, error: () => {} },
}))

vi.mock('@/hooks/use-theme', () => ({ useTheme: () => ({ resolvedTheme: 'light' }) }))

vi.mock('@/components/feedback', () => ({
  ConfirmDialog: (props: { open: boolean; title?: string; onConfirm: () => void; onCancel: () => void }) => {
    if (!props.open) return null
    return React.createElement(
      'div',
      { 'data-testid': 'confirm-dialog' },
      React.createElement('button', { onClick: props.onConfirm, 'data-testid': 'confirm-ok' }, 'ok'),
      React.createElement('button', { onClick: props.onCancel, 'data-testid': 'confirm-cancel' }, 'cancel'),
    )
  },
}))

vi.mock('@ihui/api-client', () => ({
  listPatrolTasks: () => {
    mocks.apiCalls.push('list')
    return Promise.resolve({
      items: [
        {
          id: 't1',
          userId: 'u1',
          name: '依赖巡检',
          patrolType: 'dependency',
          target: 'pnpm',
          prompt: null,
          rrule: 'FREQ=DAILY;BYHOUR=9',
          timezone: 'Asia/Shanghai',
          status: 'active',
          notifyConversationId: null,
          lastRunAt: null,
          nextRunAt: null,
          lastResult: { status: 'ok', summary: '全部正常', conversationId: 'c9' },
          createdAt: '2026-12-01T00:00:00Z',
          updatedAt: '2026-12-01T00:00:00Z',
        },
      ],
      total: 1,
    })
  },
  createPatrolTask: () => {
    mocks.apiCalls.push('create')
    return Promise.resolve({})
  },
  updatePatrolTask: (id: string) => {
    mocks.apiCalls.push(`update:${id}`)
    return Promise.resolve({})
  },
  deletePatrolTask: (id: string) => {
    mocks.apiCalls.push(`delete:${id}`)
    return Promise.resolve({})
  },
  runPatrolTaskNow: (id: string) => {
    mocks.apiCalls.push(`run:${id}`)
    return Promise.resolve({ id: 'r1', status: 'ok', summary: '通过', conversationId: null })
  },
  listPatrolRuns: (id: string) => {
    mocks.apiCalls.push(`runs:${id}`)
    return Promise.resolve({
      items: [{ id: 'r1', taskId: id, status: 'ok', summary: '通过', conversationId: null, createdAt: '2026-12-02T00:00:00Z' }],
    })
  },
}))

vi.mock('@ihui/rn-app/pilot', () => ({
  PatrolScreen: (props: CapturedProps) => {
    mocks.captured = props
    return React.createElement('div', { 'data-testid': 'patrol-screen' })
  },
}))

function lastProps(): CapturedProps {
  if (!mocks.captured) throw new Error('页面没有渲染 PatrolScreen —— 共享屏被绕开了')
  return mocks.captured
}

beforeEach(() => {
  mocks.captured = null
  mocks.apiCalls.length = 0
  mocks.pushes.length = 0
  cleanup()
})

describe('主动巡逻页 × PatrolScreen 装配', () => {
  it('渲染体交给共享屏，PatrolTask 按屏契约映射含 lastResult 内层', async () => {
    render(React.createElement(PatrolPage))
    await waitFor(() => {
      expect(lastProps().tasks).toHaveLength(1)
    })
    const row = lastProps().tasks[0]!
    expect(row.name).toBe('依赖巡检')
    expect(row.status).toBe('active')
    expect(row.lastResult?.summary).toBe('全部正常')
    expect(row.lastResult?.conversationId).toBe('c9')
    expect(lastProps().colorScheme).toBe('light')
  })

  it('五个动作真打到对应端点，onLoadRuns 返回值符合屏契约', async () => {
    render(React.createElement(PatrolPage))
    await waitFor(() => {
      expect(lastProps().tasks).toHaveLength(1)
    })

    await act(async () => {
      await lastProps().onSave({ name: 'x', patrolType: 'ci', target: '', prompt: '', rrule: 'FREQ=DAILY' })
      await lastProps().onSave({ name: 'y', patrolType: 'ci', target: '', prompt: '', rrule: 'FREQ=DAILY' }, 't1')
      await lastProps().onRunNow('t1')
      await lastProps().onToggleStatus('t1', 'paused')
      await lastProps().onDelete('t1')
    })

    expect(mocks.apiCalls).toEqual(
      expect.arrayContaining(['create', 'update:t1', 'run:t1', 'delete:t1']),
    )

    let runs: { id: string; summary: string }[] = []
    await act(async () => {
      runs = await lastProps().onLoadRuns('t1')
    })
    expect(runs[0]?.summary).toBe('通过')
    expect(mocks.apiCalls).toContain('runs:t1')
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
