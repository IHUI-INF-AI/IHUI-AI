// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { act, renderHook } from '@testing-library/react'

const bridge = vi.hoisted(() => {
  const base = {
    supported: true,
    current: '1.45.6',
    kind: 'none' as 'none' | 'update' | 'rollback',
    available: null as string | null,
    ready: false,
    mandatory: false,
    requiresBootstrap: false,
    notes: null as string | null,
    size: 0,
    reason: '',
  }
  return {
    base,
    restart: vi.fn<() => Promise<void>>(),
    deferRestart: vi.fn<() => Promise<void>>(async () => {}),
    stage: vi.fn<() => Promise<void>>(),
    check: vi.fn(async () => ({
      ...base,
      kind: 'update' as const,
      available: '1.45.8',
      size: 87166003,
    })),
    ready: vi.fn(async () => base),
  }
})

vi.mock('@/lib/tauri-bridge', () => ({
  isTauri: () => true,
  bringMainWindowToFront: vi.fn(async () => {}),
  updateV2Check: bridge.check,
  updateV2Ready: bridge.ready,
  updateV2Restart: bridge.restart,
  updateV2DeferAutoRestart: bridge.deferRestart,
  updateV2Rollback: vi.fn(async () => bridge.ready()),
  updateV2TakeRollbackNotice: vi.fn(async () => null),
  updateV2Stage: bridge.stage,
}))

vi.mock('@tauri-apps/api/event', () => ({
  listen: vi.fn(async () => vi.fn()),
}))

import { useUpdateReady } from '../use-update-ready'

afterEach(() => {
  vi.useRealTimers()
  vi.clearAllMocks()
})

describe('useUpdateReady 下载失败自动重试', () => {
  it('stage 首次因网络失败后，无需用户操作自动退避重试并成功', async () => {
    vi.useFakeTimers()
    bridge.stage.mockRejectedValueOnce(new Error('error decoding response body'))
    bridge.stage.mockResolvedValue(undefined)

    const { unmount } = renderHook(() => useUpdateReady())
    await act(async () => {
      await vi.advanceTimersByTimeAsync(0)
    })
    expect(bridge.stage).toHaveBeenCalledTimes(1)

    await act(async () => {
      await vi.advanceTimersByTimeAsync(15_000)
    })
    expect(bridge.stage).toHaveBeenCalledTimes(2)
    unmount()
  })

  it('ready 后无需点击：5 秒自动保存草稿并交棒重启', async () => {
    vi.useFakeTimers()
    const ready = { ...bridge.base, available: '1.45.9', kind: 'update' as const, ready: true }
    bridge.ready.mockResolvedValue(ready as never)
    bridge.check.mockResolvedValue(ready as never)

    const { unmount } = renderHook(() => useUpdateReady())
    await act(async () => {
      await vi.advanceTimersByTimeAsync(0)
    })
    expect(bridge.restart).not.toHaveBeenCalled()

    await act(async () => {
      await vi.advanceTimersByTimeAsync(5_000)
    })
    await act(async () => {
      await vi.advanceTimersByTimeAsync(300)
    })
    expect(bridge.restart).toHaveBeenCalledTimes(1)
    unmount()
  })

  it('点“一会再说”后取消本轮自动重启', async () => {
    vi.useFakeTimers()
    const ready = { ...bridge.base, available: '1.45.9', kind: 'update' as const, ready: true }
    bridge.ready.mockResolvedValue(ready as never)
    bridge.check.mockResolvedValue(ready as never)

    const { result, unmount } = renderHook(() => useUpdateReady())
    await act(async () => {
      await vi.advanceTimersByTimeAsync(0)
    })
    act(() => {
      result.current.deferAutoRestart()
    })
    await act(async () => {
      await vi.advanceTimersByTimeAsync(10_000)
    })
    expect(bridge.restart).not.toHaveBeenCalled()
    expect(bridge.deferRestart).toHaveBeenCalledTimes(1)
    unmount()
  })

  it('壳侧返回已推迟标记（刷新/重启后）不自动重启', async () => {
    vi.useFakeTimers()
    const ready = {
      ...bridge.base,
      available: '1.45.9',
      kind: 'update' as const,
      ready: true,
      autoRestartDeferred: true,
    }
    bridge.ready.mockResolvedValue(ready as never)
    bridge.check.mockResolvedValue(ready as never)

    const { unmount } = renderHook(() => useUpdateReady())
    await act(async () => {
      await vi.advanceTimersByTimeAsync(0)
    })
    await act(async () => {
      await vi.advanceTimersByTimeAsync(10_000)
    })
    expect(bridge.restart).not.toHaveBeenCalled()
    unmount()
  })
})
