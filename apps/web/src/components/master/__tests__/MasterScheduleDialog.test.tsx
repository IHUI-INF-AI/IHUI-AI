// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 定时任务弹窗的三条行为判据（2026-12-11 立）。
 *
 * 钉住三件事：先响的排在上、按提醒/派活分档能筛、撤销要点两下才不会误删。
 * 只 stub 全局 fetch，不连真接口；归属过滤与配额在服务端，这里不管。
 */

import { useState } from 'react'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

// next-intl：真站有 provider，组件单测没有；按 zh-CN 真词条解析，断言照旧读中文。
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

import { MasterScheduleDialog } from '@/components/master/MasterScheduleDialog'
import { popOverlay, pushOverlay } from '@/lib/overlay-stack'
import { __resetOverlayStack } from '@ihui/ui-react'

afterEach(() => {
  cleanup()
  __resetOverlayStack()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

interface Call {
  url: string
  init?: { method?: string }
}

const base = {
  kind: 'remind' as const,
  mode: null,
  target: null,
  title: null,
  triggerType: 'cron',
  triggerConfig: { hour: '9', minute: '0' },
  nextRunAt: '2026-12-12T09:00:00+08:00',
  createdAt: '2026-12-11T04:00:00+08:00',
  enabled: true,
  lastRunAt: null,
  lastStatus: null,
  lastError: null,
}

function stubSchedule(items: unknown[]): Call[] {
  const calls: Call[] = []
  vi.stubGlobal('fetch', async (url: string, init?: Call['init']) => {
    calls.push({ url: String(url), init })
    if (String(url).endsWith('/api/master/schedule') && (init?.method ?? 'GET') === 'GET') {
      return new Response(
        JSON.stringify({
          code: 0,
          message: 'ok',
          data: { total: items.length, count: items.length, items },
        }),
        { status: 200, headers: { 'content-type': 'application/json' } },
      )
    }
    return new Response(JSON.stringify({ code: 0, message: 'ok', data: {} }), {
      status: 200,
      headers: { 'content-type': 'application/json' },
    })
  })
  return calls
}

function ScheduleHarness({ onClose }: { onClose?: () => void }) {
  const [open, setOpen] = useState(false)
  return (
    <>
      <button type="button" onClick={() => setOpen(true)}>
        打开待办
      </button>
      <MasterScheduleDialog
        open={open}
        onClose={() => {
          onClose?.()
          setOpen(false)
        }}
      />
    </>
  )
}

describe('MasterScheduleDialog', () => {
  it('先响的排在上面', async () => {
    stubSchedule([
      { ...base, taskId: 'late', text: '晚的那条', nextRunAt: '2026-12-12T10:00:00+08:00' },
      { ...base, taskId: 'early', text: '早的那条', nextRunAt: '2026-12-12T08:00:00+08:00' },
    ])
    render(<MasterScheduleDialog open onClose={() => {}} />)

    await waitFor(() => expect(screen.getByText('早的那条')).toBeTruthy())
    const rows = Array.from(document.querySelectorAll('li')).map((li) => li.textContent ?? '')
    expect(rows[0]).toContain('早的那条')
    expect(rows[1]).toContain('晚的那条')
  })

  it('点「提醒」只看提醒，点「派活」只看派活', async () => {
    stubSchedule([
      { ...base, taskId: 'r1', text: '提醒一', kind: 'remind' },
      {
        ...base,
        taskId: 'd1',
        text: '派活一',
        kind: 'dispatch',
        mode: 'single',
        target: '内容策划助手',
      },
    ])
    render(<MasterScheduleDialog open onClose={() => {}} />)

    await waitFor(() => expect(screen.getByText('提醒一')).toBeTruthy())

    fireEvent.click(screen.getByRole('button', { name: '提醒 1' }))
    await waitFor(() => expect(screen.queryByText('派活一')).toBeNull())
    expect(screen.getByText('提醒一')).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: '派活 1' }))
    await waitFor(() => expect(screen.queryByText('提醒一')).toBeNull())
    expect(screen.getByText('派活一')).toBeTruthy()
  })

  it('撤销要点两下：第一下只挂起确认，第二下才真删', async () => {
    const calls = stubSchedule([{ ...base, taskId: 'x1', text: '待撤的那条' }])
    render(<MasterScheduleDialog open onClose={() => {}} />)

    const first = await screen.findByLabelText('撤销定时任务 待撤的那条')
    fireEvent.click(first)
    await waitFor(() => expect(screen.getByText(/再点一次垃圾桶/)).toBeTruthy())
    expect(calls.filter((call) => call.init?.method === 'DELETE')).toHaveLength(0)

    fireEvent.click(screen.getByLabelText('再点一次确认撤销 待撤的那条'))
    await waitFor(() => expect(calls.some((call) => call.init?.method === 'DELETE')).toBe(true))
  })

  it('上次结果能点开看全文，再点收起', async () => {
    const longResult =
      '流水线 3 步全部跑完：第 1 步取材 12 条、第 2 步整理成 4 段、第 3 步发出并写入会话，耗时 42 秒。'
    stubSchedule([
      {
        ...base,
        taskId: 'r1',
        text: '有结果的那条',
        lastRunAt: '2026-12-11T20:06:00+08:00',
        lastStatus: 'ok',
        lastResult: longResult,
      },
    ])
    render(<MasterScheduleDialog open onClose={() => {}} />)

    await waitFor(() => expect(screen.getByText('有结果的那条')).toBeTruthy())
    // 收起态只露截断摘要，全文还没出现
    expect(screen.queryByText(longResult)).toBeNull()

    fireEvent.click(screen.getByRole('button', { name: '看结果' }))
    await waitFor(() => expect(screen.getByText(longResult)).toBeTruthy())

    fireEvent.click(screen.getByRole('button', { name: '收起结果' }))
    await waitFor(() => expect(screen.queryByText(longResult)).toBeNull())
  })

  it('上次没跑成时，报错原文说人话（不摆英文布尔、不留内部编号）', async () => {
    stubSchedule([
      {
        ...base,
        taskId: 'e1',
        text: '上次失败的那条',
        lastRunAt: '2026-12-11T20:06:00+08:00',
        lastStatus: 'error',
        lastError: '子智能体没有产出结果：True 0f3c2a9e-1111-2222-3333-444455556666',
      },
    ])
    const { container } = render(<MasterScheduleDialog open onClose={() => {}} />)

    await waitFor(() => expect(screen.getByText('上次失败的那条')).toBeTruthy())
    const text = container.textContent ?? ''
    expect(text).toContain('上游只回了失败标记')
    expect(text).not.toContain('True')
    expect(text).not.toContain('0f3c2a9e')
  })

  it('待办合流：有待确认时顶部给入口，读不到时不给（不拿 0 冒充）', async () => {
    stubSchedule([])
    const onOpenApprovals = vi.fn()
    render(
      <MasterScheduleDialog
        open
        onClose={() => {}}
        pendingCount={2}
        onOpenApprovals={onOpenApprovals}
      />,
    )
    await waitFor(() => expect(screen.getByText(/还有 2 件等你确认/)).toBeTruthy())
    fireEvent.click(screen.getByRole('button', { name: '去处理' }))
    expect(onOpenApprovals).toHaveBeenCalledTimes(1)
  })

  it('待办合流：条数读不到或为 0 时不出现入口', async () => {
    stubSchedule([])
    const { rerender } = render(
      <MasterScheduleDialog open onClose={() => {}} pendingCount={null} />,
    )
    await waitFor(() => expect(screen.queryByText(/件等你确认/)).toBeNull())

    rerender(<MasterScheduleDialog open onClose={() => {}} pendingCount={0} />)
    await waitFor(() => expect(screen.queryByText(/件等你确认/)).toBeNull())
  })

  /**
   * Esc 互斥（2026-12-14）：弹窗常叠在驾驶舱工作区之上，
   * 上面再压一层时按 Esc 只能退最上面那层，不能连带把定时任务弹窗也关掉。
   */
  it('Esc 关自己；上面还压着一层时不关', async () => {
    stubSchedule([])
    const onClose = vi.fn()
    render(<MasterScheduleDialog open onClose={onClose} />)

    pushOverlay('agent-brief:above')
    fireEvent.keyDown(document, { key: 'Escape' })
    expect(onClose).not.toHaveBeenCalled()

    popOverlay('agent-brief:above')
    fireEvent.keyDown(document, { key: 'Escape' })
    expect(onClose).toHaveBeenCalledTimes(1)
  })

  it('焦点圈在弹层内：Tab 首尾循环，Esc 关闭后还给打开它的按钮', async () => {
    stubSchedule([])
    render(<ScheduleHarness />)

    const trigger = screen.getByRole('button', { name: '打开待办' })
    trigger.focus()
    fireEvent.click(trigger)
    await screen.findByRole('dialog', { name: '待办' })

    const first = screen.getByRole('button', { name: '新建定时任务' })
    const close = screen.getByRole('button', { name: '关闭待办' })
    await waitFor(() => expect(document.activeElement).toBe(first))

    close.focus()
    fireEvent.keyDown(document, { key: 'Tab' })
    expect(document.activeElement).toBe(first)

    first.focus()
    fireEvent.keyDown(document, { key: 'Tab', shiftKey: true })
    expect(document.activeElement).toBe(close)

    fireEvent.keyDown(document, { key: 'Escape' })
    await waitFor(() => expect(screen.queryByRole('dialog', { name: '待办' })).toBeNull())
    expect(document.activeElement).toBe(trigger)
  })

  it('新建表单展开后自动聚焦文本栏；Esc 先收起表单，再按一次才关弹窗', async () => {
    stubSchedule([])
    const onClose = vi.fn()
    render(<MasterScheduleDialog open onClose={onClose} />)

    fireEvent.click(screen.getByRole('button', { name: '新建定时任务' }))
    const textarea = await screen.findByLabelText('提醒什么')
    await waitFor(() => expect(document.activeElement).toBe(textarea))

    fireEvent.keyDown(document, { key: 'Escape' })
    await waitFor(() => expect(screen.queryByLabelText('提醒什么')).toBeNull())
    expect(onClose).not.toHaveBeenCalled()

    fireEvent.keyDown(document, { key: 'Escape' })
    expect(onClose).toHaveBeenCalledTimes(1)
  })

  it('7×24 常驻可暂停和恢复：只切换 enabled，保留原配置并显示已暂停', async () => {
    const calls: Array<{ url: string; init?: { method?: string; body?: string } }> = []
    const item = {
      ...base,
      taskId: 'always-1',
      kind: 'dispatch' as const,
      mode: 'parallel',
      target: '并行分工 3 人',
      title: '7×24 常驻运转 · 内容组',
      text: '全天候自动推进',
      triggerType: 'interval',
      triggerConfig: { minutes: 5 },
      enabled: true,
    }
    vi.stubGlobal('fetch', async (url: string, init?: { method?: string; body?: string }) => {
      calls.push({ url: String(url), init })
      if (String(url).endsWith('/api/master/schedule') && (init?.method ?? 'GET') === 'GET') {
        return new Response(JSON.stringify({ code: 0, message: 'ok', data: { items: [item] } }), {
          status: 200,
          headers: { 'content-type': 'application/json' },
        })
      }
      if (String(url).includes('/api/master/schedule/always-1') && init?.method === 'PATCH') {
        const patch = JSON.parse(String(init.body)) as { enabled: boolean }
        return new Response(
          JSON.stringify({
            code: 0,
            message: 'ok',
            data: {
              updated: {
                ...item,
                enabled: patch.enabled,
                nextRunAt: patch.enabled ? '2026-12-12T09:00:00+08:00' : null,
              },
            },
          }),
          { status: 200, headers: { 'content-type': 'application/json' } },
        )
      }
      return new Response(JSON.stringify({ code: 0, message: 'ok', data: {} }), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      })
    })
    render(<MasterScheduleDialog open onClose={() => {}} />)

    fireEvent.click(
      await screen.findByRole('button', { name: '暂停定时任务 7×24 常驻运转 · 内容组' }),
    )
    await waitFor(() => expect(screen.getByText('已暂停')).toBeTruthy())
    expect(screen.getByRole('button', { name: '恢复定时任务 7×24 常驻运转 · 内容组' })).toBeTruthy()
    expect(screen.getByText(/已暂停，恢复后按原节奏接着跑/)).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: '恢复定时任务 7×24 常驻运转 · 内容组' }))
    await waitFor(() =>
      expect(
        screen.getByRole('button', { name: '暂停定时任务 7×24 常驻运转 · 内容组' }),
      ).toBeTruthy(),
    )
    const patches = calls
      .filter((call) => call.init?.method === 'PATCH')
      .map((call) => JSON.parse(String(call.init?.body)) as { enabled: boolean })
    expect(patches).toEqual([{ enabled: false }, { enabled: true }])
  })

  it('读不到定时任务时可点「重新读取」，不用关掉重开', async () => {
    let failSchedule = true
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string, init?: { method?: string }) => {
        if (String(url).endsWith('/api/master/schedule') && (init?.method ?? 'GET') === 'GET') {
          if (failSchedule) {
            return new Response(JSON.stringify({ detail: '暂时不可用' }), {
              status: 503,
              headers: new Headers({ 'content-type': 'application/json' }),
            })
          }
          return new Response(
            JSON.stringify({
              code: 0,
              message: 'ok',
              data: {
                total: 1,
                count: 1,
                items: [{ ...base, taskId: 'back', text: '恢复后的那条' }],
              },
            }),
            { status: 200, headers: new Headers({ 'content-type': 'application/json' }) },
          )
        }
        return new Response(JSON.stringify({ code: 0, message: 'ok', data: {} }), {
          status: 200,
          headers: new Headers({ 'content-type': 'application/json' }),
        })
      }),
    )
    render(<MasterScheduleDialog open onClose={() => {}} />)

    const retry = await screen.findByRole('button', { name: '重新读取' }, { timeout: 5000 })
    failSchedule = false
    fireEvent.click(retry)
    expect(await screen.findByText('恢复后的那条')).toBeTruthy()
    expect(screen.queryByRole('button', { name: '重新读取' })).toBeNull()
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
