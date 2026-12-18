// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
import { act, renderHook, waitFor } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

import { useMasterNudge } from '../use-master-nudge'
import type { MasterChatStorage, MasterRequest } from '../master-chat-types'

function makeStorage(initial: Record<string, string> = {}) {
  const store = new Map<string, string>(Object.entries(initial))
  const storage: MasterChatStorage = {
    getItem: vi.fn(async (key: string) => store.get(key) ?? null),
    setItem: vi.fn(async (key: string, value: string) => {
      store.set(key, value)
    }),
    removeItem: vi.fn(async (key: string) => {
      store.delete(key)
    }),
  }
  return { storage, store }
}

describe('useMasterNudge', () => {
  it('水位之后新完成的顶层运行：播结果、推进水位，收起后消失', async () => {
    const endedAt = new Date(Date.now() - 60_000).toISOString()
    const startedAt = new Date(Date.now() - 120_000).toISOString()
    const { storage, store } = makeStorage({
      'master:run-report-at:s1': new Date(Date.now() - 180_000).toISOString(),
    })
    const request = vi.fn(async () => ({
      success: true,
      data: {
        items: [
          {
            id: 'r1',
            status: 'succeeded',
            goal: '做报表',
            artifactCount: 2,
            startedAt,
            endedAt,
          },
        ],
      },
    })) as unknown as MasterRequest
    const { result } = renderHook(() =>
      useMasterNudge({ request, storage, sessionId: 's1', pollMs: 60_000 }),
    )
    await waitFor(() => expect(result.current.nudge?.title).toBe('你让我做的事有结果了'))
    expect(result.current.nudge?.tone).toBe('green')
    expect(result.current.nudge?.detail).toContain('「做报表」做完了')
    expect(result.current.taskDock).toEqual({ total: 1, active: 0, latestStatus: 'succeeded' })
    expect(store.get('master:run-report-at:s1')).toBe(endedAt)
    act(() => result.current.dismiss())
    expect(result.current.nudge).toBeNull()
  })

  it('待确认压着且没有新结果：出金色提醒，指向更多→待你确认', async () => {
    const { storage } = makeStorage()
    const request = vi.fn(async () => ({
      success: true,
      data: { items: [] },
    })) as unknown as MasterRequest
    const { result } = renderHook(() =>
      useMasterNudge({ request, storage, sessionId: 's1', pending: 2, pollMs: 60_000 }),
    )
    await waitFor(() => expect(result.current.nudge?.tone).toBe('gold'))
    expect(result.current.nudge?.detail).toContain('2 件删除申请')
    expect(result.current.nudge?.detail).toContain('待你确认')
  })

  it('24 小时内最近失败：出红色提醒，带清洗后的原因', async () => {
    const { storage } = makeStorage()
    const endedAt = new Date(Date.now() - 60_000).toISOString()
    const request = vi.fn(async () => ({
      success: true,
      data: {
        items: [
          {
            id: 'f1',
            status: 'failed',
            goal: '整理发票',
            errorMessage: '子智能体没有产出结果：True 0f3c2a9e-aaaa-bbbb-cccc-ddddeeeeffff',
            endedAt,
          },
        ],
      },
    })) as unknown as MasterRequest
    const { result } = renderHook(() =>
      useMasterNudge({ request, storage, sessionId: 's1', pollMs: 60_000 }),
    )
    await waitFor(() => expect(result.current.nudge?.title).toBe('刚才那件没跑成'))
    expect(result.current.nudge?.tone).toBe('red')
    expect(result.current.nudge?.detail).toContain('「整理发票」没跑成')
    expect(result.current.nudge?.detail).not.toContain('0f3c2a9e')
  })

  it('本会话任务坞摘要：子运行不计入，活跃集只数顶层，最新状态取最新创建的一条', async () => {
    const { storage } = makeStorage()
    const request = vi.fn(async () => ({
      success: true,
      data: {
        items: [
          {
            id: 'child',
            status: 'running',
            parentRunId: 'p1',
            createdAt: '2026-12-17T09:00:00.000Z',
          },
          {
            id: 'running1',
            status: 'running',
            createdAt: '2026-12-17T08:00:00.000Z',
          },
          {
            id: 'done1',
            status: 'succeeded',
            createdAt: '2026-12-17T07:00:00.000Z',
            endedAt: '2026-12-17T07:05:00.000Z',
          },
        ],
      },
    })) as unknown as MasterRequest
    const { result } = renderHook(() =>
      useMasterNudge({ request, storage, sessionId: 's1', pollMs: 60_000 }),
    )
    await waitFor(() => expect(result.current.taskDock).not.toBeNull())
    expect(result.current.taskDock).toEqual({ total: 2, active: 1, latestStatus: 'running' })
  })

  it('屏幕失焦时停轮询，回到总管（enabled 变 true）再重读', async () => {
    const { storage } = makeStorage()
    const request = vi.fn(async () => ({
      success: true,
      data: {
        items: [
          {
            id: 'done1',
            status: 'succeeded',
            createdAt: '2026-12-17T07:00:00.000Z',
            endedAt: '2026-12-17T07:05:00.000Z',
          },
        ],
      },
    })) as unknown as MasterRequest
    const { result, rerender } = renderHook(
      ({ enabled }) =>
        useMasterNudge({ request, storage, sessionId: 's1', pollMs: 60_000, enabled }),
      { initialProps: { enabled: false } },
    )
    await new Promise((resolve) => setTimeout(resolve, 20))
    expect(request).not.toHaveBeenCalled()
    expect(result.current.taskDock).toBeNull()
    rerender({ enabled: true })
    await waitFor(() => expect(result.current.taskDock).not.toBeNull())
    expect(request).toHaveBeenCalledTimes(1)
  })
})
