// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { act, renderHook, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { useMasterReports } from '../use-master-reports'
import type { MasterRequest } from '../master-chat-types'

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('useMasterReports', () => {
  it('读取值班汇报并把全部已读发到同一组接口', async () => {
    let marked = false
    const request = vi.fn(async (url: string, init?: { method?: string }) => {
      if (url.includes('/api/master/chat/reports/read') && init?.method === 'POST') {
        marked = true
        return { success: true, data: { seen_at: new Date().toISOString() } }
      }
      return {
        success: true,
        data: {
          items: [
            {
              id: 'r1',
              title: '7×24 常驻 · 官网值守',
              kind: 'always_on',
              ok: true,
              status: 'success',
              summary: '巡检完成',
              detail: '',
              created_at: new Date().toISOString(),
            },
          ],
          total: 1,
          unread: marked ? 0 : 1,
          seen_at: null,
        },
      }
    }) as unknown as MasterRequest
    const { result } = renderHook(() => useMasterReports({ request, enabled: true }))

    await waitFor(() => expect(result.current.unread).toBe(1))
    expect(request).toHaveBeenCalledWith('/api/master/chat/reports?limit=50')
    expect(result.current.items).toHaveLength(1)

    let ok = false
    await act(async () => {
      ok = await result.current.markAllRead()
    })
    expect(ok).toBe(true)
    expect(request).toHaveBeenCalledWith('/api/master/chat/reports/read', { method: 'POST' })
    await waitFor(() => expect(result.current.unread).toBe(0))
  })

  it('把总管跟进建议发给执行接口并返回剩余次数提示', async () => {
    const request = vi.fn(async (url: string, init?: { method?: string; body?: string }) => {
      if (url.includes('/api/master/chat/reports/execute') && init?.method === 'POST') {
        return { success: true, data: { queued: true, remaining: 4 } }
      }
      return {
        success: true,
        data: {
          items: [
            {
              id: 'f1',
              title: '总管跟进 · 全队研讨 · 内容组',
              kind: 'master_auto_followup',
              ok: true,
              status: 'success',
              summary: '建议先出 3 个选题',
              detail: '建议先让内容组出 3 个选题，再交接给设计组。',
              created_at: new Date().toISOString(),
            },
          ],
          total: 1,
          unread: 1,
          seen_at: null,
          execution: { usedToday: 1, dailyLimit: 5, remaining: 4 },
        },
      }
    }) as unknown as MasterRequest
    const { result } = renderHook(() => useMasterReports({ request, enabled: true }))
    await waitFor(() => expect(result.current.items).toHaveLength(1))
    expect(result.current.execution).toEqual({ usedToday: 1, dailyLimit: 5, remaining: 4 })

    let outcome = { ok: false, message: '' }
    await act(async () => {
      outcome = await result.current.executeReport('f1')
    })
    expect(outcome.ok).toBe(true)
    expect(outcome.message).toContain('今天还能执行 4 次')
    expect(result.current.executingId).toBeNull()
    const executeCall = (request as unknown as { mock: { calls: unknown[][] } }).mock.calls.find(
      (call) => String(call[0]).includes('/chat/reports/execute'),
    )
    expect(executeCall?.[1]).toMatchObject({ method: 'POST' })
    expect(JSON.parse(String((executeCall?.[1] as { body?: string })?.body))).toEqual({
      report_id: 'f1',
    })
  })

  it('把任意值班汇报发给支招接口并返回提示', async () => {
    const request = vi.fn(async (url: string, init?: { method?: string; body?: string }) => {
      if (url.includes('/api/master/chat/reports/followup') && init?.method === 'POST') {
        return { success: true, data: { queued: true } }
      }
      return {
        success: true,
        data: {
          items: [
            {
              id: 'r1',
              title: '每日早报',
              kind: 'schedule',
              ok: false,
              status: 'failed',
              summary: '接口 500',
              detail: '接口 500',
              created_at: new Date().toISOString(),
            },
          ],
          total: 1,
          unread: 1,
          seen_at: null,
        },
      }
    }) as unknown as MasterRequest
    const { result } = renderHook(() => useMasterReports({ request, enabled: true }))
    await waitFor(() => expect(result.current.items).toHaveLength(1))

    let outcome = { ok: false, message: '' }
    await act(async () => {
      outcome = await result.current.requestFollowup('r1')
    })
    expect(outcome.ok).toBe(true)
    expect(outcome.message).toContain('已请总管支招')
    expect(result.current.followupId).toBeNull()
    const followupCall = (request as unknown as { mock: { calls: unknown[][] } }).mock.calls.find(
      (call) => String(call[0]).includes('/chat/reports/followup'),
    )
    expect(followupCall?.[1]).toMatchObject({ method: 'POST' })
    expect(JSON.parse(String((followupCall?.[1] as { body?: string })?.body))).toEqual({
      report_id: 'r1',
    })
  })

  it('读取当前执行中的总管建议与开始时间', async () => {
    const request = vi.fn(async () => ({
      success: true,
      data: {
        items: [
          {
            id: 'f1',
            title: '总管跟进 · 每日早报',
            kind: 'master_auto_followup',
            ok: true,
            status: 'success',
            summary: '建议把日报发到群里。',
            detail: '',
            created_at: new Date().toISOString(),
          },
        ],
        total: 1,
        unread: 0,
        seen_at: null,
        executing: [{ reportId: 'f1', startedAt: '2026-12-17T09:00:00Z' }],
      },
    })) as unknown as MasterRequest
    const { result } = renderHook(() => useMasterReports({ request, enabled: true }))
    await waitFor(() =>
      expect(result.current.executing).toEqual([
        { reportId: 'f1', startedAt: '2026-12-17T09:00:00Z' },
      ]),
    )
  })

  it('读取当前正在支招的原始汇报与开始时间', async () => {
    const request = vi.fn(async () => ({
      success: true,
      data: {
        items: [
          {
            id: 'r1',
            title: '每日早报',
            kind: 'schedule',
            ok: false,
            status: 'failed',
            summary: '接口 500',
            detail: '接口 500',
            created_at: new Date().toISOString(),
          },
        ],
        total: 1,
        unread: 0,
        seen_at: null,
        suggesting: [{ reportId: 'r1', startedAt: '2026-12-17T09:00:00Z' }],
      },
    })) as unknown as MasterRequest
    const { result } = renderHook(() => useMasterReports({ request, enabled: true }))
    await waitFor(() =>
      expect(result.current.suggesting).toEqual([
        { reportId: 'r1', startedAt: '2026-12-17T09:00:00Z' },
      ]),
    )
  })

  it('把多条待处理建议一次性交给总管并返回汇总与逐条回执', async () => {
    const request = vi.fn(async (url: string, init?: { method?: string; body?: string }) => {
      if (url.includes('/api/master/chat/reports/execute-batch') && init?.method === 'POST') {
        return {
          success: true,
          data: {
            results: [
              { reportId: 'f1', queued: true },
              { reportId: 'f2', queued: false, reason: 'over_budget' },
            ],
            queued: 1,
            skipped: 1,
            remaining: 0,
            dailyLimit: 5,
            usedToday: 5,
          },
        }
      }
      return {
        success: true,
        data: {
          items: [
            {
              id: 'f1',
              title: '总管跟进 · 每日早报',
              kind: 'master_auto_followup',
              ok: true,
              status: 'success',
              summary: '建议把日报发到群里。',
              detail: '',
              created_at: new Date().toISOString(),
            },
          ],
          total: 1,
          unread: 0,
          seen_at: null,
          execution: { usedToday: 4, dailyLimit: 5, remaining: 1 },
        },
      }
    }) as unknown as MasterRequest
    const { result } = renderHook(() => useMasterReports({ request, enabled: true }))
    await waitFor(() => expect(result.current.items).toHaveLength(1))

    let outcome: Awaited<ReturnType<typeof result.current.executeReports>> = {
      ok: false,
      message: '',
      result: null,
    }
    await act(async () => {
      outcome = await result.current.executeReports(['f1', 'f2', 'f1'])
    })
    expect(outcome.ok).toBe(true)
    expect(outcome.message).toBe('已交给总管 1 条，跳过 1 条；今天还能执行 0 次。')
    expect(outcome.result?.queued).toBe(1)
    expect(result.current.batchExecuting).toBe(false)
    const batchCall = (request as unknown as { mock: { calls: unknown[][] } }).mock.calls.find(
      (call) => String(call[0]).includes('/chat/reports/execute-batch'),
    )
    expect(batchCall?.[1]).toMatchObject({ method: 'POST' })
    expect(JSON.parse(String((batchCall?.[1] as { body?: string })?.body))).toEqual({
      report_ids: ['f1', 'f2'],
    })
  })

  it('把多条没跑成的汇报一次性请总管支招并返回汇总与逐条回执', async () => {
    const request = vi.fn(async (url: string, init?: { method?: string; body?: string }) => {
      if (url.includes('/api/master/chat/reports/followup-batch') && init?.method === 'POST') {
        return {
          success: true,
          data: {
            results: [
              { reportId: 'd1', queued: true },
              { reportId: 'd2', queued: false, reason: 'already_running' },
            ],
            queued: 1,
            skipped: 1,
          },
        }
      }
      return {
        success: true,
        data: {
          items: [
            {
              id: 'd1',
              title: '每日早报',
              kind: 'schedule',
              ok: false,
              status: 'failed',
              summary: '接口 500',
              detail: '接口 500',
              created_at: new Date().toISOString(),
            },
          ],
          total: 1,
          unread: 0,
          seen_at: null,
        },
      }
    }) as unknown as MasterRequest
    const { result } = renderHook(() => useMasterReports({ request, enabled: true }))
    await waitFor(() => expect(result.current.items).toHaveLength(1))

    let outcome: Awaited<ReturnType<typeof result.current.requestFollowups>> = {
      ok: false,
      message: '',
      result: null,
    }
    await act(async () => {
      outcome = await result.current.requestFollowups(['d1', 'd2', 'd1'])
    })
    expect(outcome.ok).toBe(true)
    expect(outcome.message).toBe(
      '已请总管为 1 条汇报支招，跳过 1 条；想好后会生成新的「总管跟进」建议。',
    )
    expect(outcome.result?.queued).toBe(1)
    expect(result.current.batchFollowupExecuting).toBe(false)
    const batchCall = (request as unknown as { mock: { calls: unknown[][] } }).mock.calls.find(
      (call) => String(call[0]).includes('/chat/reports/followup-batch'),
    )
    expect(batchCall?.[1]).toMatchObject({ method: 'POST' })
    expect(JSON.parse(String((batchCall?.[1] as { body?: string })?.body))).toEqual({
      report_ids: ['d1', 'd2'],
    })
  })

  it('加载更早时放大每页条数并保留已加载的历史', async () => {
    const makeItem = (id: string, title: string) => ({
      id,
      title,
      kind: 'schedule',
      ok: true,
      status: 'success',
      summary: title,
      detail: '',
      created_at: new Date().toISOString(),
    })
    const request = vi.fn(async (url: string) => {
      const limit = Number(new URL(url, 'http://localhost').searchParams.get('limit') ?? '50')
      return {
        success: true,
        data: {
          items:
            limit >= 100
              ? [makeItem('r1', '今日早报'), makeItem('r2', '昨天晚报')]
              : [makeItem('r1', '今日早报')],
          total: 2,
          unread: 0,
          seen_at: null,
        },
      }
    }) as unknown as MasterRequest
    const { result } = renderHook(() => useMasterReports({ request, enabled: true }))
    await waitFor(() => expect(result.current.items).toHaveLength(1))
    expect(result.current.hasMore).toBe(true)

    act(() => {
      result.current.loadMore()
    })
    await waitFor(() => expect(result.current.items).toHaveLength(2))
    expect(request).toHaveBeenCalledWith('/api/master/chat/reports?limit=100')
    expect(result.current.hasMore).toBe(false)
    expect(result.current.loadingMore).toBe(false)
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
