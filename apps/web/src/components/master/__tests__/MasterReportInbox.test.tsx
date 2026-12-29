// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useState } from 'react'
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { afterEach, describe, expect, it, vi } from 'vitest'

// 唯一搜索框已收口到共享 SearchInput（点击展开面板，输入本体在面板里），面板本体由该组件
// 自己的单测覆盖；本文件只验业务筛选行为，故用总管域共用替身（search-input-stub）退化成受控 input。
vi.mock('@ihui/ui-react/search-input', async () => ({
  SearchInput: (await import('./search-input-stub')).SearchInputStub,
}))

vi.mock('next-intl', async () => {
  const { default: zh } = await import('@ihui/i18n/messages/web/zh-CN.json')
  const lookup = (ns: string, key: string) => {
    let node: unknown = zh
    for (const part of `${ns}.${key}`.split('.')) {
      node = (node as Record<string, unknown> | undefined)?.[part]
    }
    return typeof node === 'string' ? node : key
  }
  const nsCache = new Map<string, (key: string, values?: Record<string, unknown>) => string>()
  const withNs = (ns: string) => {
    const cached = nsCache.get(ns)
    if (cached) return cached
    const fn = (key: string, values?: Record<string, unknown>) =>
      lookup(ns, key).replace(/\{(\w+)\}/g, (m, k) =>
        values && k in values ? String(values[k]) : m,
      )
    nsCache.set(ns, fn)
    return fn
  }
  return {
    useTranslations: (ns = '') => withNs(ns),
    useLocale: () => 'zh-CN',
    NextIntlClientProvider: ({ children }: { children: unknown }) => children,
  }
})

import { okEnvelope } from './envelope-response'
import { MasterReportInbox } from '../MasterReportInbox'
import { isTopOverlay, pushOverlay } from '@/lib/overlay-stack'
import { __resetOverlayStack } from '@ihui/ui-react'

afterEach(() => {
  cleanup()
  __resetOverlayStack()
  vi.unstubAllGlobals()
})

function Harness({ onOpenSession }: { onOpenSession: (sid: string) => void }) {
  const [open, setOpen] = useState(false)
  return (
    <MasterReportInbox
      open={open}
      onToggle={() => setOpen((value) => !value)}
      onClose={() => setOpen(false)}
      onOpenSession={onOpenSession}
    />
  )
}

function renderInbox(onOpenSession = vi.fn()) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  })
  const view = render(
    <QueryClientProvider client={queryClient}>
      <Harness onOpenSession={onOpenSession} />
    </QueryClientProvider>,
  )
  return { ...view, onOpenSession }
}

function reportsPayload(unread: number) {
  const now = new Date().toISOString()
  return {
    items: [
      {
        id: 'r1',
        title: '7×24 常驻 · 官网值守',
        kind: 'always_on',
        ok: true,
        status: 'success',
        summary: '巡检完成，没有发现异常',
        detail: '',
        created_at: now,
      },
      {
        id: 'r2',
        title: '7×24 常驻 · 官网值守',
        kind: 'always_on',
        ok: false,
        status: 'failed',
        summary: '接口返回 500',
        detail: '',
        created_at: now,
      },
      {
        id: 'r3',
        title: '每日早报',
        kind: 'scheduled',
        ok: true,
        status: 'success',
        summary: '早报已生成',
        detail: '',
        created_at: now,
      },
    ],
    total: 3,
    unread,
    seen_at: null,
  }
}

describe('MasterReportInbox 值班汇报收件箱', () => {
  it('展示未读角标、今日汇总与按班组分组，可展开看明细', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() => okEnvelope(reportsPayload(2))),
    )
    renderInbox()

    const trigger = await screen.findByRole('button', { name: /值班汇报，2 条未读/ })
    fireEvent.click(trigger)

    await screen.findByRole('dialog', { name: '值班汇报' })
    expect(screen.getByText('今日 3 轮')).toBeTruthy()
    expect(screen.getByText('成功 2')).toBeTruthy()
    expect(screen.getByText('没跑成 1')).toBeTruthy()
    expect(screen.getByText('7×24 常驻 · 官网值守')).toBeTruthy()
    expect(screen.getByText('每日早报')).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: /7×24 常驻 · 官网值守/ }))
    await screen.findAllByText('巡检完成，没有发现异常')
    await screen.findByText('接口返回 500')
  })

  it('打开值班汇报时焦点直接进入面板，按 Esc 收起后回到入口按钮', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() => okEnvelope(reportsPayload(2))),
    )
    renderInbox()
    const trigger = await screen.findByRole('button', { name: /值班汇报，2 条未读/ })
    fireEvent.click(trigger)
    const dialog = await screen.findByRole('dialog', { name: '值班汇报' })

    await waitFor(() => expect(document.activeElement).toBe(dialog))
    fireEvent.keyDown(dialog, { key: 'Escape' })
    expect(screen.queryByRole('dialog', { name: '值班汇报' })).toBeNull()
    expect(document.activeElement).toBe(trigger)
  })

  it('按 Esc 只收起值班汇报并把焦点还给入口，不连带关掉底层 AI 面板', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() => okEnvelope(reportsPayload(2))),
    )
    pushOverlay('ai-side-panel-close')
    const panelEsc = vi.fn()
    const onPanelKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && isTopOverlay('ai-side-panel-close')) panelEsc()
    }
    document.addEventListener('keydown', onPanelKeyDown)
    try {
      renderInbox()
      const trigger = await screen.findByRole('button', { name: /值班汇报，2 条未读/ })
      fireEvent.click(trigger)
      const dialog = await screen.findByRole('dialog', { name: '值班汇报' })
      expect(trigger.getAttribute('aria-controls')).toBe('master-report-inbox-panel')
      const refresh = within(dialog).getByRole('button', { name: '刷新值班汇报' })
      refresh.focus()
      fireEvent.keyDown(refresh, { key: 'Escape' })

      expect(screen.queryByRole('dialog', { name: '值班汇报' })).toBeNull()
      expect(document.activeElement).toBe(trigger)
      expect(panelEsc).not.toHaveBeenCalled()
      expect(isTopOverlay('ai-side-panel-close')).toBe(true)
    } finally {
      document.removeEventListener('keydown', onPanelKeyDown)
    }
  })

  it('点遮罩收起值班汇报后焦点回到入口按钮', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() => okEnvelope(reportsPayload(0))),
    )
    renderInbox()
    const trigger = await screen.findByRole('button', { name: /值班汇报/ })
    fireEvent.click(trigger)
    const dialog = await screen.findByRole('dialog', { name: '值班汇报' })
    within(dialog).getByRole('button', { name: '刷新值班汇报' }).focus()

    fireEvent.click(screen.getByTestId('master-report-inbox-backdrop'))
    expect(screen.queryByRole('dialog', { name: '值班汇报' })).toBeNull()
    expect(document.activeElement).toBe(trigger)
  })

  it('全部已读后清空角标并打开完整记录', async () => {
    let marked = false
    const fetchMock = vi.fn((url: string, init?: RequestInit) => {
      if (String(url).includes('/chat/reports/read') && init?.method === 'POST') {
        marked = true
        return okEnvelope({ seen_at: new Date().toISOString() })
      }
      return okEnvelope(reportsPayload(marked ? 0 : 2))
    })
    vi.stubGlobal('fetch', fetchMock)
    const { onOpenSession } = renderInbox()

    const trigger = await screen.findByRole('button', { name: /值班汇报，2 条未读/ })
    fireEvent.click(trigger)
    await screen.findByRole('dialog', { name: '值班汇报' })
    fireEvent.click(screen.getByRole('button', { name: /全部已读/ }))

    await waitFor(() =>
      expect(
        fetchMock.mock.calls.some((call) => String(call[0]).includes('/chat/reports/read')),
      ).toBe(true),
    )
    const pendingTrigger = await screen.findByRole('button', {
      name: /值班汇报，1 条待处理/,
    })
    // 待处理角标走统一 Tooltip(不再用原生 title):键盘聚焦后气泡展开,无原生 title。
    const badge = within(pendingTrigger).getByText('1')
    expect(badge.getAttribute('title')).toBeNull()
    fireEvent.keyDown(window, { key: 'Tab' })
    fireEvent.focus(badge)
    expect(screen.getByRole('tooltip').textContent).toContain('1 条待处理')
    fireEvent.blur(badge)

    fireEvent.click(screen.getByRole('button', { name: '打开完整记录' }))
    expect(onOpenSession).toHaveBeenCalledWith('master-notify')
  })

  it('总管跟进建议可展开看全文并一键交给总管执行', async () => {
    const now = new Date().toISOString()
    const payload = {
      items: [
        {
          id: 'f1',
          title: '总管跟进 · 全队研讨 · 内容组',
          kind: 'master_auto_followup',
          ok: true,
          status: 'success',
          summary: '建议先让内容组出 3 个选题，再交接给设计组。',
          detail: '建议先让内容组出 3 个选题，再交接给设计组，并把结果写进交付物。',
          created_at: now,
        },
      ],
      total: 1,
      unread: 1,
      seen_at: null,
      execution: { usedToday: 1, dailyLimit: 5, remaining: 4 },
    }
    const fetchMock = vi.fn((url: string, init?: RequestInit) => {
      if (String(url).includes('/chat/reports/execute') && init?.method === 'POST') {
        return okEnvelope({ queued: true, remaining: 4 })
      }
      return okEnvelope(payload)
    })
    vi.stubGlobal('fetch', fetchMock)
    renderInbox()

    fireEvent.click(await screen.findByRole('button', { name: /值班汇报，1 条未读/ }))
    await screen.findByRole('dialog', { name: '值班汇报' })
    expect(screen.getByText('今日执行剩余 4/5')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: /总管跟进 · 全队研讨 · 内容组/ }))
    await screen.findByText('建议先让内容组出 3 个选题，再交接给设计组，并把结果写进交付物。')

    fireEvent.click(screen.getByRole('button', { name: '交给总管执行' }))
    await waitFor(() =>
      expect(
        fetchMock.mock.calls.some((call) => String(call[0]).includes('/chat/reports/execute')),
      ).toBe(true),
    )
    const executeCall = fetchMock.mock.calls.find((call) =>
      String(call[0]).includes('/chat/reports/execute'),
    )
    expect(executeCall?.[1]?.method).toBe('POST')
    expect(JSON.parse(String(executeCall?.[1]?.body))).toEqual({ report_id: 'f1' })
  })

  it('已有成功执行结果的总管跟进建议显示「总管已执行」且不能重复点', async () => {
    const now = new Date().toISOString()
    const payload = {
      items: [
        {
          id: 'exec-1',
          title: '总管执行结果 · 全队研讨 · 内容组',
          kind: 'master_auto_execution',
          ok: true,
          status: 'succeeded',
          summary: '已让内容组给出 3 个选题',
          detail: '',
          created_at: now,
          execution_of: 'f1',
        },
        {
          id: 'f1',
          title: '总管跟进 · 全队研讨 · 内容组',
          kind: 'master_auto_followup',
          ok: true,
          status: 'succeeded',
          summary: '建议先让内容组出 3 个选题',
          detail: '建议先让内容组出 3 个选题，再交接给设计组。',
          created_at: now,
        },
      ],
      total: 2,
      unread: 0,
      seen_at: null,
    }
    vi.stubGlobal(
      'fetch',
      vi.fn(() => okEnvelope(payload)),
    )
    renderInbox()

    fireEvent.click(await screen.findByRole('button', { name: '值班汇报' }))
    await screen.findByRole('dialog', { name: '值班汇报' })
    fireEvent.click(screen.getByRole('button', { name: /总管跟进 · 全队研讨 · 内容组/ }))
    const doneButton = await screen.findByRole('button', { name: '总管已执行' })
    expect((doneButton as HTMLButtonElement).disabled).toBe(true)
  })

  it('定时任务等普通汇报可展开后一键请总管支招', async () => {
    const fetchMock = vi.fn((url: string, init?: RequestInit) => {
      if (String(url).includes('/chat/reports/followup') && init?.method === 'POST') {
        return okEnvelope({ queued: true })
      }
      return okEnvelope(reportsPayload(0))
    })
    vi.stubGlobal('fetch', fetchMock)
    renderInbox()

    fireEvent.click(await screen.findByRole('button', { name: '值班汇报' }))
    await screen.findByRole('dialog', { name: '值班汇报' })
    fireEvent.click(screen.getByRole('button', { name: /每日早报/ }))
    fireEvent.click(await screen.findByRole('button', { name: '请总管支招' }))

    await waitFor(() =>
      expect(
        fetchMock.mock.calls.some((call) => String(call[0]).includes('/chat/reports/followup')),
      ).toBe(true),
    )
    const followupCall = fetchMock.mock.calls.find((call) =>
      String(call[0]).includes('/chat/reports/followup'),
    )
    expect(followupCall?.[1]?.method).toBe('POST')
    expect(JSON.parse(String(followupCall?.[1]?.body))).toEqual({ report_id: 'r3' })
    expect(screen.queryByRole('button', { name: '交给总管执行' })).toBeNull()
  })

  it('总管执行中显示实时状态与用时且按钮不可重复点', async () => {
    const now = new Date()
    const payload = {
      items: [
        {
          id: 'f1',
          title: '总管跟进 · 每日早报',
          kind: 'master_auto_followup',
          ok: true,
          status: 'success',
          summary: '建议把日报发到群里。',
          detail: '建议把日报发到群里，并同步给运营组。',
          created_at: now.toISOString(),
        },
      ],
      total: 1,
      unread: 0,
      seen_at: null,
      executing: [{ reportId: 'f1', startedAt: new Date(now.getTime() - 5_000).toISOString() }],
    }
    vi.stubGlobal(
      'fetch',
      vi.fn(() => okEnvelope(payload)),
    )
    renderInbox()

    fireEvent.click(await screen.findByRole('button', { name: '值班汇报' }))
    await screen.findByRole('dialog', { name: '值班汇报' })
    fireEvent.click(screen.getByRole('button', { name: /总管跟进 · 每日早报/ }))

    const runningButton = await screen.findByRole('button', { name: '总管执行中…' })
    expect((runningButton as HTMLButtonElement).disabled).toBe(true)
    expect(
      screen.getByText(/总管正在后台执行这条建议（已用时 \d+ 秒），完成后结果会自动出现在这里。/),
    ).toBeTruthy()
  })

  it('上次执行失败后在跟进建议上显示原因并允许再试一次', async () => {
    const now = new Date().toISOString()
    const payload = {
      items: [
        {
          id: 'f1',
          title: '总管跟进 · 每日早报',
          kind: 'master_auto_followup',
          ok: true,
          status: 'success',
          summary: '建议把日报发到群里。',
          detail: '建议把日报发到群里。',
          created_at: now,
        },
        {
          id: 'exec-fail',
          title: '总管执行结果 · 每日早报',
          kind: 'master_auto_execution',
          ok: false,
          status: 'failed',
          summary: '总管执行没跑成：模型超时',
          detail: '总管执行没跑成：模型超时，请稍后再试。',
          created_at: now,
          execution_of: 'f1',
        },
      ],
      total: 2,
      unread: 0,
      seen_at: null,
      executing: [],
    }
    const fetchMock = vi.fn((url: string, init?: RequestInit) => {
      if (String(url).includes('/chat/reports/execute') && init?.method === 'POST') {
        return okEnvelope({ queued: true, remaining: 3 })
      }
      return okEnvelope(payload)
    })
    vi.stubGlobal('fetch', fetchMock)
    renderInbox()

    fireEvent.click(await screen.findByRole('button', { name: '值班汇报' }))
    await screen.findByRole('dialog', { name: '值班汇报' })

    fireEvent.click(screen.getByRole('button', { name: /总管执行结果 · 每日早报/ }))
    await screen.findByText('总管执行没跑成：模型超时，请稍后再试。')
    fireEvent.click(screen.getByRole('button', { name: /总管执行结果 · 每日早报/ }))

    fireEvent.click(screen.getByRole('button', { name: /总管跟进 · 每日早报/ }))
    await screen.findByText('上次执行没跑成：模型超时')
    const retryButton = await screen.findByRole('button', { name: '再让总管试一次' })
    fireEvent.click(retryButton)
    await waitFor(() =>
      expect(
        fetchMock.mock.calls.some((call) => String(call[0]).includes('/chat/reports/execute')),
      ).toBe(true),
    )
  })

  it('跟进建议展开后按时间线展示历次执行尝试、状态、耗时与结果', async () => {
    const payload = {
      items: [
        {
          id: 'f1',
          title: '总管跟进 · 每日早报',
          kind: 'master_auto_followup',
          ok: true,
          status: 'success',
          summary: '建议把日报发到群里。',
          detail: '建议把日报发到群里。',
          created_at: '2026-12-17T09:35:00Z',
        },
        {
          id: 'run-1',
          title: '总管执行结果 · 每日早报',
          kind: 'master_auto_execution',
          ok: false,
          status: 'failed',
          summary: '总管执行没跑成：模型超时',
          detail: '总管执行没跑成：模型超时',
          created_at: '2026-12-17T09:05:00Z',
          execution_of: 'f1',
          duration_ms: 4_500,
        },
        {
          id: 'run-2',
          title: '总管执行结果 · 每日早报',
          kind: 'master_auto_execution',
          ok: true,
          status: 'succeeded',
          summary: '已把日报发到运营群。',
          detail: '已把日报发到运营群。',
          created_at: '2026-12-17T09:32:00Z',
          execution_of: 'f1',
          duration_ms: 12_000,
        },
      ],
      total: 3,
      unread: 0,
      seen_at: null,
      executing: [],
    }
    vi.stubGlobal(
      'fetch',
      vi.fn(() => okEnvelope(payload)),
    )
    renderInbox()

    fireEvent.click(await screen.findByRole('button', { name: '值班汇报' }))
    await screen.findByRole('dialog', { name: '值班汇报' })
    fireEvent.click(screen.getByRole('button', { name: /总管跟进 · 每日早报/ }))

    await screen.findByText('第 1 次 没跑成')
    expect(screen.getByText('第 2 次 成功')).toBeTruthy()
    expect(screen.getByText(/用时 5 秒/)).toBeTruthy()
    expect(screen.getByText(/用时 12 秒/)).toBeTruthy()
    expect((await screen.findAllByText(/已把日报发到运营群/)).length).toBeGreaterThan(0)
  })

  it('可按待处理、执行成功、执行失败筛选，切回全部恢复完整分组', async () => {
    const now = new Date().toISOString()
    const payload = {
      items: [
        {
          id: 'r1',
          title: '7×24 常驻 · 官网值守',
          kind: 'always_on',
          ok: true,
          status: 'success',
          summary: '巡检完成',
          detail: '',
          created_at: now,
        },
        {
          id: 'r2',
          title: '7×24 常驻 · 官网值守',
          kind: 'always_on',
          ok: false,
          status: 'failed',
          summary: '接口返回 500',
          detail: '',
          created_at: now,
        },
        {
          id: 'r3',
          title: '每日早报',
          kind: 'schedule',
          ok: true,
          status: 'success',
          summary: '早报已生成',
          detail: '',
          created_at: now,
        },
        {
          id: 'f1',
          title: '总管跟进 · 内容组',
          kind: 'master_auto_followup',
          ok: true,
          status: 'success',
          summary: '建议补发一条通知',
          detail: '',
          created_at: now,
        },
        {
          id: 'exec-fail',
          title: '总管执行结果 · 内容组',
          kind: 'master_auto_execution',
          ok: false,
          status: 'failed',
          summary: '总管执行没跑成：模型超时',
          detail: '',
          created_at: now,
          execution_of: 'f1',
        },
        {
          id: 'f2',
          title: '总管跟进 · 运营组',
          kind: 'master_auto_followup',
          ok: true,
          status: 'success',
          summary: '已执行完的建议',
          detail: '',
          created_at: now,
        },
        {
          id: 'exec-ok',
          title: '总管执行结果 · 运营组',
          kind: 'master_auto_execution',
          ok: true,
          status: 'succeeded',
          summary: '已把日报发到群里',
          detail: '',
          created_at: now,
          execution_of: 'f2',
        },
      ],
      total: 7,
      unread: 0,
      seen_at: null,
      executing: [],
    }
    vi.stubGlobal(
      'fetch',
      vi.fn(() => okEnvelope(payload)),
    )
    renderInbox()

    fireEvent.click(await screen.findByRole('button', { name: '值班汇报' }))
    await screen.findByRole('dialog', { name: '值班汇报' })

    const pendingChip = screen.getByRole('button', { name: /^待处理\s*\d+$/ })
    fireEvent.click(pendingChip)
    expect(pendingChip.getAttribute('aria-pressed')).toBe('true')
    expect(screen.getByText('7×24 常驻 · 官网值守')).toBeTruthy()
    expect(screen.queryByText('每日早报')).toBeNull()
    expect(screen.queryByText('总管跟进 · 运营组')).toBeNull()
    expect(screen.queryByText('总管执行结果 · 内容组')).toBeNull()
    expect(screen.getByText(/当前筛选 2 条/)).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: /^没跑成\s*2$/ }))
    expect(screen.getByText('7×24 常驻 · 官网值守')).toBeTruthy()
    expect(screen.getByText('总管执行结果 · 内容组')).toBeTruthy()
    expect(screen.queryByText('每日早报')).toBeNull()
    expect(screen.queryByText('总管执行结果 · 运营组')).toBeNull()

    fireEvent.click(screen.getByRole('button', { name: /执行成功/ }))
    expect(screen.getByText('总管执行结果 · 运营组')).toBeTruthy()
    expect(screen.queryByText('总管执行结果 · 内容组')).toBeNull()

    fireEvent.click(screen.getByRole('button', { name: /执行失败/ }))
    expect(screen.getByText('总管执行结果 · 内容组')).toBeTruthy()
    expect(screen.queryByText('总管执行结果 · 运营组')).toBeNull()

    fireEvent.click(screen.getByRole('button', { name: /^全部\s*\d+$/ }))
    expect(screen.getByText('每日早报')).toBeTruthy()
    expect(screen.getByText('总管跟进 · 运营组')).toBeTruthy()
  })

  it('可把待处理的总管跟进建议批量交给总管，并显示逐条回执', async () => {
    const now = new Date().toISOString()
    const payload = {
      items: [
        {
          id: 'f1',
          title: '总管跟进 · 每日早报',
          kind: 'master_auto_followup',
          ok: true,
          status: 'success',
          summary: '建议把日报发到群里',
          detail: '',
          created_at: now,
        },
        {
          id: 'f2',
          title: '总管跟进 · 内容组',
          kind: 'master_auto_followup',
          ok: true,
          status: 'success',
          summary: '建议补发一条通知',
          detail: '',
          created_at: now,
        },
        {
          id: 'f3',
          title: '总管跟进 · 运营组',
          kind: 'master_auto_followup',
          ok: true,
          status: 'success',
          summary: '已执行过的建议',
          detail: '',
          created_at: now,
        },
        {
          id: 'exec-ok',
          title: '总管执行结果 · 运营组',
          kind: 'master_auto_execution',
          ok: true,
          status: 'succeeded',
          summary: '已把日报发到群里',
          detail: '',
          created_at: now,
          execution_of: 'f3',
        },
      ],
      total: 4,
      unread: 0,
      seen_at: null,
      executing: [],
    }
    const batchResult = {
      results: [
        { reportId: 'f1', queued: true },
        { reportId: 'f2', queued: false, reason: 'over_budget' },
      ],
      queued: 1,
      skipped: 1,
      remaining: 0,
      dailyLimit: 5,
      usedToday: 5,
    }
    const fetchMock = vi.fn((url: string, init?: RequestInit) => {
      if (String(url).includes('/chat/reports/execute-batch') && init?.method === 'POST') {
        return okEnvelope(batchResult)
      }
      return okEnvelope(payload)
    })
    vi.stubGlobal('fetch', fetchMock)
    renderInbox()

    fireEvent.click(await screen.findByRole('button', { name: /值班汇报/ }))
    await screen.findByRole('dialog', { name: '值班汇报' })
    fireEvent.click(await screen.findByRole('button', { name: '批量交给总管 2' }))

    await waitFor(() =>
      expect(
        fetchMock.mock.calls.some((call) =>
          String(call[0]).includes('/chat/reports/execute-batch'),
        ),
      ).toBe(true),
    )
    const batchCall = fetchMock.mock.calls.find((call) =>
      String(call[0]).includes('/chat/reports/execute-batch'),
    )
    expect(batchCall?.[1]?.method).toBe('POST')
    expect(JSON.parse(String(batchCall?.[1]?.body))).toEqual({ report_ids: ['f1', 'f2'] })

    await screen.findByText('批量回执 · 已交给总管 1 条，跳过 1 条；今天还能执行 0 次。')
    expect(screen.getByText('已排队')).toBeTruthy()
    expect(screen.getByText('总管跟进 · 内容组：今日总管执行次数已用完')).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: '收起批量回执' }))
    expect(screen.queryByText(/批量回执/)).toBeNull()
  })

  it('可把没跑成的值班汇报批量请总管支招，并显示逐条回执', async () => {
    const now = new Date().toISOString()
    const payload = {
      items: [
        {
          id: 'd1',
          title: '每日早报',
          kind: 'schedule',
          ok: false,
          status: 'failed',
          summary: '接口 500',
          detail: '接口 500',
          created_at: now,
        },
        {
          id: 'd2',
          title: '夜间巡检',
          kind: 'schedule',
          ok: false,
          status: 'failed',
          summary: '巡检超时',
          detail: '巡检超时',
          created_at: now,
        },
        {
          id: 'd3',
          title: '周报任务',
          kind: 'schedule',
          ok: false,
          status: 'failed',
          summary: '写入失败',
          detail: '写入失败',
          created_at: now,
        },
        {
          id: 'follow-d3',
          title: '总管跟进 · 周报任务',
          kind: 'master_auto_followup',
          ok: true,
          status: 'success',
          summary: '建议先重试写入',
          detail: '',
          created_at: now,
          followup_of: 'd3',
        },
        {
          id: 'ok-1',
          title: '官网值守',
          kind: 'always_on',
          ok: true,
          status: 'success',
          summary: '巡检正常',
          detail: '',
          created_at: now,
        },
      ],
      total: 5,
      unread: 0,
      seen_at: null,
      executing: [],
    }
    const followupBatchResult = {
      results: [
        { reportId: 'd1', queued: true },
        { reportId: 'd2', queued: false, reason: 'already_running' },
      ],
      queued: 1,
      skipped: 1,
    }
    const fetchMock = vi.fn((url: string, init?: RequestInit) => {
      if (String(url).includes('/chat/reports/followup-batch') && init?.method === 'POST') {
        return okEnvelope(followupBatchResult)
      }
      return okEnvelope(payload)
    })
    vi.stubGlobal('fetch', fetchMock)
    renderInbox()

    fireEvent.click(await screen.findByRole('button', { name: '值班汇报' }))
    await screen.findByRole('dialog', { name: '值班汇报' })
    fireEvent.click(await screen.findByRole('button', { name: '批量支招 2' }))

    await waitFor(() =>
      expect(
        fetchMock.mock.calls.some((call) =>
          String(call[0]).includes('/chat/reports/followup-batch'),
        ),
      ).toBe(true),
    )
    const batchCall = fetchMock.mock.calls.find((call) =>
      String(call[0]).includes('/chat/reports/followup-batch'),
    )
    expect(batchCall?.[1]?.method).toBe('POST')
    expect(JSON.parse(String(batchCall?.[1]?.body))).toEqual({ report_ids: ['d1', 'd2'] })

    await screen.findByText(
      '支招回执 · 已请总管为 1 条汇报支招，跳过 1 条；想好后会生成新的「总管跟进」建议。',
    )
    expect(screen.getByText('已排队')).toBeTruthy()
    expect(screen.getByText('夜间巡检：总管正在处理这一条')).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: '收起支招回执' }))
    expect(screen.queryByText(/支招回执/)).toBeNull()
  })

  it('已被总管支过招的汇报显示「总管已支招」且不重复列入批量支招', async () => {
    const now = new Date().toISOString()
    const payload = {
      items: [
        {
          id: 'd3',
          title: '周报任务',
          kind: 'schedule',
          ok: false,
          status: 'failed',
          summary: '写入失败',
          detail: '写入失败',
          created_at: now,
        },
        {
          id: 'follow-d3',
          title: '总管跟进 · 周报任务',
          kind: 'master_auto_followup',
          ok: true,
          status: 'success',
          summary: '建议先重试写入',
          detail: '',
          created_at: now,
          followup_of: 'd3',
        },
        {
          id: 'exec-d3',
          title: '总管执行结果 · 周报任务',
          kind: 'master_auto_execution',
          ok: true,
          status: 'succeeded',
          summary: '已重试写入成功',
          detail: '',
          created_at: now,
          execution_of: 'follow-d3',
        },
      ],
      total: 3,
      unread: 0,
      seen_at: null,
      executing: [],
    }
    vi.stubGlobal(
      'fetch',
      vi.fn(() => okEnvelope(payload)),
    )
    renderInbox()

    fireEvent.click(await screen.findByRole('button', { name: '值班汇报' }))
    await screen.findByRole('dialog', { name: '值班汇报' })
    expect(screen.queryByRole('button', { name: /批量支招/ })).toBeNull()
    fireEvent.click(screen.getByText('周报任务'))
    const suggestedButton = await screen.findByRole('button', { name: '总管已支招' })
    expect((suggestedButton as HTMLButtonElement).disabled).toBe(true)
    expect(screen.getByText('总管跟进建议已执行成功，这条已跟进解决。')).toBeTruthy()
  })

  it('正在支招的汇报显示支招中与用时，不重复列入批量支招', async () => {
    const now = new Date().toISOString()
    const payload = {
      items: [
        {
          id: 'd1',
          title: '每日早报',
          kind: 'schedule',
          ok: false,
          status: 'failed',
          summary: '接口 500',
          detail: '接口 500',
          created_at: now,
        },
        {
          id: 'd2',
          title: '夜间巡检',
          kind: 'always_on',
          ok: false,
          status: 'failed',
          summary: '超时',
          detail: '超时',
          created_at: now,
        },
      ],
      total: 2,
      unread: 0,
      seen_at: null,
      executing: [],
      suggesting: [{ reportId: 'd1', startedAt: now }],
    }
    vi.stubGlobal(
      'fetch',
      vi.fn(() => okEnvelope(payload)),
    )
    renderInbox()

    fireEvent.click(await screen.findByRole('button', { name: '值班汇报' }))
    await screen.findByRole('dialog', { name: '值班汇报' })
    expect(screen.getByRole('status').textContent).toContain('总管正在为 1 条汇报支招')
    expect(screen.getByRole('button', { name: '批量支招 1' })).toBeTruthy()

    fireEvent.click(screen.getByText('每日早报'))
    const suggestingButton = await screen.findByRole('button', { name: '总管支招中…' })
    expect((suggestingButton as HTMLButtonElement).disabled).toBe(true)
    expect(screen.getByText(/总管正在为这条汇报支招（已用时/)).toBeTruthy()
  })

  it('可一键同时处理待执行建议与需支招的失败回报，并显示合并摘要', async () => {
    const now = new Date().toISOString()
    const payload = {
      items: [
        {
          id: 'f1',
          title: '总管跟进 · 内容组',
          kind: 'master_auto_followup',
          ok: true,
          status: 'success',
          summary: '建议补发一条通知',
          detail: '',
          created_at: now,
        },
        {
          id: 'd1',
          title: '夜间巡检',
          kind: 'always_on',
          ok: false,
          status: 'failed',
          summary: '巡检超时',
          detail: '巡检超时',
          created_at: now,
        },
      ],
      total: 2,
      unread: 0,
      seen_at: null,
      execution: { usedToday: 1, dailyLimit: 5, remaining: 4 },
      executing: [],
      suggesting: [],
    }
    const fetchMock = vi.fn((url: string, init?: RequestInit) => {
      if (String(url).includes('/chat/reports/execute-batch') && init?.method === 'POST') {
        return okEnvelope({
          results: [{ reportId: 'f1', queued: true }],
          queued: 1,
          skipped: 0,
          remaining: 3,
          dailyLimit: 5,
          usedToday: 2,
        })
      }
      if (String(url).includes('/chat/reports/followup-batch') && init?.method === 'POST') {
        return okEnvelope({
          results: [{ reportId: 'd1', queued: true }],
          queued: 1,
          skipped: 0,
        })
      }
      return okEnvelope(payload)
    })
    vi.stubGlobal('fetch', fetchMock)
    renderInbox()

    fireEvent.click(await screen.findByRole('button', { name: '值班汇报' }))
    await screen.findByRole('dialog', { name: '值班汇报' })
    fireEvent.click(screen.getByRole('button', { name: '一键处理待办 2' }))

    await waitFor(() =>
      expect(
        fetchMock.mock.calls.some((call) =>
          String(call[0]).includes('/chat/reports/execute-batch'),
        ) &&
          fetchMock.mock.calls.some((call) =>
            String(call[0]).includes('/chat/reports/followup-batch'),
          ),
      ).toBe(true),
    )
    await screen.findByText(
      '一键处理完成：已交给总管执行 1 条；已请总管为 1 条汇报支招。完成后结果会自动刷新到值班汇报里。',
    )
    expect(screen.getByText(/批量回执 · 已交给总管 1 条/)).toBeTruthy()
    expect(screen.getByText(/支招回执 · 已请总管为 1 条汇报支招/)).toBeTruthy()
  })

  it('历史汇报超过首屏条数时可加载更早并放大每页条数', async () => {
    const now = new Date().toISOString()
    const item = (id: string, title: string) => ({
      id,
      title,
      kind: 'schedule',
      ok: true,
      status: 'success',
      summary: `${title}完成`,
      detail: '',
      created_at: now,
    })
    const fetchMock = vi.fn((url: string) => {
      const limit = Number(
        new URL(String(url), 'http://localhost').searchParams.get('limit') ?? '50',
      )
      const all = [item('r1', '今日早报'), item('r2', '昨天晚报'), item('r3', '前天周报')]
      return okEnvelope({
        items: limit <= 50 ? all.slice(0, 2) : all,
        total: all.length,
        unread: 0,
        seen_at: null,
      })
    })
    vi.stubGlobal('fetch', fetchMock)
    renderInbox()

    fireEvent.click(await screen.findByRole('button', { name: '值班汇报' }))
    await screen.findByRole('dialog', { name: '值班汇报' })
    expect(screen.getByText('今日早报')).toBeTruthy()
    expect(screen.queryByText('前天周报')).toBeNull()
    expect(screen.getByText('最近 2 条里今日 2 轮')).toBeTruthy()
    expect(screen.getByText('累计 3 条')).toBeTruthy()
    expect(screen.getByText('已展示最近 2 条 / 共 3 条')).toBeTruthy()
    const loadMore = await screen.findByRole('button', { name: '加载更早（还有 1 条）' })
    fireEvent.click(loadMore)

    await waitFor(() =>
      expect(fetchMock.mock.calls.some((call) => String(call[0]).includes('limit=100'))).toBe(true),
    )
    await screen.findByText('前天周报')
    expect(screen.getByText('今日 3 轮')).toBeTruthy()
    expect(screen.getByText('累计 3 条')).toBeTruthy()
    expect(screen.queryByRole('button', { name: /加载更早/ })).toBeNull()
  })

  it('可按关键词搜索汇报标题、摘要与正文，并显示无匹配提示', async () => {
    const now = new Date().toISOString()
    const payload = {
      items: [
        {
          id: 'r1',
          title: '官网值守',
          kind: 'always_on',
          ok: false,
          status: 'failed',
          summary: '接口返回 500',
          detail: '上游接口超时',
          created_at: now,
        },
        {
          id: 'r2',
          title: '每日早报',
          kind: 'schedule',
          ok: true,
          status: 'success',
          summary: '早报已生成',
          detail: '',
          created_at: now,
        },
      ],
      total: 2,
      unread: 0,
      seen_at: null,
      executing: [],
      suggesting: [],
    }
    vi.stubGlobal(
      'fetch',
      vi.fn(() => okEnvelope(payload)),
    )
    renderInbox()

    fireEvent.click(await screen.findByRole('button', { name: '值班汇报' }))
    await screen.findByRole('dialog', { name: '值班汇报' })
    const searchInput = screen.getByLabelText('搜索值班汇报')
    fireEvent.change(searchInput, { target: { value: '接口' } })

    expect(screen.getByText('官网值守')).toBeTruthy()
    expect(screen.queryByText('每日早报')).toBeNull()
    expect(screen.getByRole('button', { name: /^全部\s*1$/ })).toBeTruthy()
    expect(screen.getByRole('button', { name: /^待处理\s*1$/ })).toBeTruthy()
    expect(screen.getAllByText('接口', { selector: 'mark' }).length).toBeGreaterThan(0)
    // 搜索命中后自动展开首个班组，明细里的「复制这条」直接可用，不用再点一次展开。
    expect(screen.getByRole('button', { name: '复制这条' })).toBeTruthy()

    fireEvent.change(searchInput, { target: { value: '官网 500' } })
    expect(screen.getAllByText('官网', { selector: 'mark' }).length).toBeGreaterThan(0)
    expect(screen.queryByText('每日早报')).toBeNull()
    expect(screen.getByRole('button', { name: /^全部\s*1$/ })).toBeTruthy()

    // 搜索框自带的清空钮与空态里的「清空搜索」动作同名：先按搜索框范围点前者。
    const box = searchInput.parentElement as HTMLElement
    fireEvent.click(within(box).getByRole('button', { name: '清空搜索' }))
    expect(screen.getByText('每日早报')).toBeTruthy()
    expect(within(box).queryByRole('button', { name: '清空搜索' })).toBeNull()

    fireEvent.change(searchInput, { target: { value: '查无此项' } })
    expect(
      screen.getByText('没有找到匹配「查无此项」的值班汇报，换个关键词，或加载更早的历史再找找。'),
    ).toBeTruthy()
    // 空态里的「清空搜索」按钮渲染在搜索框之后，取最后一个即空态动作。
    const clearButtons = screen.getAllByRole('button', { name: '清空搜索' })
    fireEvent.click(clearButtons[clearButtons.length - 1]!)
    expect(screen.getByText('每日早报')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: /^执行成功\s*0$/ }))
    expect(screen.getByText('这个筛选下没有值班汇报，切回「全部」看看。')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: '切回「全部」' }))
    expect(screen.getByText('每日早报')).toBeTruthy()
  })

  it('可把今日值班简报复制到剪贴板', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined)
    const original = Object.getOwnPropertyDescriptor(navigator, 'clipboard')
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { writeText },
    })
    try {
      vi.stubGlobal(
        'fetch',
        vi.fn(() => okEnvelope(reportsPayload(0))),
      )
      renderInbox()
      fireEvent.click(await screen.findByRole('button', { name: '值班汇报' }))
      await screen.findByRole('dialog', { name: '值班汇报' })
      fireEvent.click(screen.getByRole('button', { name: '复制简报' }))
      await waitFor(() => expect(writeText).toHaveBeenCalledTimes(1))
      const text = String(writeText.mock.calls[0]?.[0] ?? '')
      expect(text).toContain('值班简报 ·')
      expect(text).toContain('7×24 常驻 · 官网值守')
      expect(text).toContain('没跑成')
    } finally {
      if (original) Object.defineProperty(navigator, 'clipboard', original)
      else Reflect.deleteProperty(navigator, 'clipboard')
    }
  })

  it('展开某条汇报后可单独复制这条汇报文本', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined)
    const original = Object.getOwnPropertyDescriptor(navigator, 'clipboard')
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { writeText },
    })
    try {
      const base = reportsPayload(0)
      vi.stubGlobal(
        'fetch',
        vi.fn(() =>
          okEnvelope({
            items: [base.items[1]],
            total: 1,
            unread: 0,
            seen_at: null,
          }),
        ),
      )
      renderInbox()
      fireEvent.click(await screen.findByRole('button', { name: '值班汇报' }))
      await screen.findByRole('dialog', { name: '值班汇报' })
      fireEvent.click(screen.getByRole('button', { name: /7×24 常驻 · 官网值守/ }))
      fireEvent.click(await screen.findByRole('button', { name: '复制这条' }))
      await waitFor(() => expect(writeText).toHaveBeenCalledTimes(1))
      const text = String(writeText.mock.calls[0]?.[0] ?? '')
      expect(text).toContain('【没跑成】7×24 常驻 · 官网值守')
      expect(text).toContain('接口返回 500')
    } finally {
      if (original) Object.defineProperty(navigator, 'clipboard', original)
      else Reflect.deleteProperty(navigator, 'clipboard')
    }
  })

  it('同一班组超过首屏 6 条时可再显示更多', async () => {
    const base = Date.now()
    const items = Array.from({ length: 8 }, (_, index) => ({
      id: `p${index + 1}`,
      title: '7×24 常驻 · 官网值守',
      kind: 'always_on',
      ok: true,
      status: 'success',
      summary: `第${index + 1}次巡检`,
      detail: '',
      created_at: new Date(base - index * 60_000).toISOString(),
    }))
    vi.stubGlobal(
      'fetch',
      vi.fn(() =>
        okEnvelope({ items, total: 8, unread: 0, seen_at: null, executing: [], suggesting: [] }),
      ),
    )
    renderInbox()
    fireEvent.click(await screen.findByRole('button', { name: '值班汇报' }))
    await screen.findByRole('dialog', { name: '值班汇报' })
    fireEvent.click(screen.getByRole('button', { name: /7×24 常驻 · 官网值守/ }))

    expect(screen.getAllByText('第1次巡检').length).toBeGreaterThan(0)
    expect(screen.queryByText('第8次巡检')).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: '再显示更多（还有 2 条）' }))
    expect(screen.getAllByText('第8次巡检').length).toBeGreaterThan(0)
    expect(screen.queryByRole('button', { name: /再显示更多/ })).toBeNull()
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
