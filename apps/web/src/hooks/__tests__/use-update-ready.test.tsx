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
  updateV2Restart: vi.fn(async () => {}),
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
})
