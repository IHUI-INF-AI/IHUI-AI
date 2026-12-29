// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { cleanup, render, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { MasterRunView } from '../master-types'

const h = vi.hoisted(() => ({
  pathname: '/orders',
  panelOpen: false,
  masterMode: false,
  pending: null as number | null,
  push: vi.fn(),
  toast: Object.assign(vi.fn(), { success: vi.fn(), error: vi.fn() }),
}))

vi.mock('next/navigation', () => ({
  usePathname: () => h.pathname,
  useRouter: () => ({ push: h.push }),
}))
vi.mock('next-intl', () => ({
  useTranslations: () => (key: string, params?: Record<string, unknown>) =>
    params ? `${key}(${JSON.stringify(params)})` : key,
}))
vi.mock('@/stores/ai-panel', () => ({
  useAiPanelStore: (sel: (s: { open: boolean; masterMode: boolean }) => unknown) =>
    sel({ open: h.panelOpen, masterMode: h.masterMode }),
}))
vi.mock('@/hooks/use-master-pending-count', () => ({
  useMasterPendingCount: () => h.pending,
}))
vi.mock('@/components/common/Toaster', () => ({ toast: h.toast }))
// 2026-12-14 起轮询加游客守卫（未登录不拉运行账本）。本文件验的是「通知怎么弹」，
// 与登录态无关，直接放行轮询，避免用例被环境守卫挡在门外。
vi.mock('@/lib/auth-poll-guard', () => ({
  isPollingLoggedIn: () => true,
  onPollingAuthChange: () => () => {},
}))

import { MasterGlobalNotifier } from '../MasterGlobalNotifier'

const KEY = 'master:global-report-at'

function runView(overrides: Partial<MasterRunView> = {}): MasterRunView {
  return {
    id: 'r1',
    definitionName: '写周报',
    goal: '写周报',
    status: 'succeeded',
    mode: 'single',
    parentRunId: null,
    createdAt: '2026-12-09T00:00:00.000Z',
    startedAt: '2026-12-09T00:00:00.000Z',
    endedAt: '2026-12-09T01:00:00.000Z',
    artifactCount: 1,
    errorMessage: null,
    ...overrides,
  }
}

function stubRuns(items: MasterRunView[]) {
  vi.stubGlobal(
    'fetch',
    vi.fn(
      async () =>
        new Response(JSON.stringify({ code: 0, message: 'ok', data: { items } }), { status: 200 }),
    ),
  )
}

describe('MasterGlobalNotifier', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    window.localStorage.clear()
    h.pathname = '/orders'
    h.panelOpen = false
    h.masterMode = false
    h.pending = null
  })

  afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
  })

  it('离开总管区,新完成的任务弹轻通知并推进水位', async () => {
    window.localStorage.setItem(KEY, '2026-12-09T00:30:00.000Z')
    stubRuns([runView()])
    render(<MasterGlobalNotifier />)
    // 组件首拍有意延后 1200ms（避开首屏请求高峰），断言必须等过首拍。
    await waitFor(() => expect(h.toast.success).toHaveBeenCalledTimes(1), { timeout: 3000 })
    expect(h.toast.success).toHaveBeenCalledWith(
      '写周报',
      expect.objectContaining({ description: 'runDone' }),
    )
    expect(window.localStorage.getItem(KEY)).toBe('2026-12-09T01:00:00.000Z')
  })

  it('首次进入只写基线,不翻旧账', async () => {
    stubRuns([runView()])
    render(<MasterGlobalNotifier />)
    await waitFor(() => expect(window.localStorage.getItem(KEY)).toBeTruthy(), { timeout: 3000 })
    expect(h.toast.success).not.toHaveBeenCalled()
    expect(h.toast.error).not.toHaveBeenCalled()
  })

  it('在总管区内不请求不播报,让位给会话消息条', async () => {
    h.pathname = '/master?view=tasks'
    window.localStorage.setItem(KEY, '2026-12-09T00:30:00.000Z')
    stubRuns([runView()])
    render(<MasterGlobalNotifier />)
    // 等过 1200ms 首拍，确认确实一条请求都不发，而不是只测了延后窗口。
    await new Promise((resolve) => setTimeout(resolve, 1400))
    expect(fetch).not.toHaveBeenCalled()
    expect(h.toast.success).not.toHaveBeenCalled()
  })

  it('待确认新增才弹,首次读到不弹', async () => {
    window.localStorage.setItem(KEY, new Date().toISOString())
    stubRuns([runView()])
    h.pending = 0
    const { rerender } = render(<MasterGlobalNotifier />)
    await waitFor(() => expect(fetch).toHaveBeenCalled(), { timeout: 3000 })
    expect(h.toast).not.toHaveBeenCalled()
    h.pending = 2
    rerender(<MasterGlobalNotifier />)
    await waitFor(() => expect(h.toast).toHaveBeenCalledTimes(1))
    expect(h.toast).toHaveBeenCalledWith(
      'approvalTitle',
      expect.objectContaining({ description: 'approvalBody({"count":2})' }),
    )
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
