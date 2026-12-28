// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { act, renderHook, waitFor } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

import { useMasterPulse } from '../use-master-pulse'

describe('useMasterPulse', () => {
  it('enabled=false 时不轮询；回到 true 立刻现读三态', async () => {
    const loadRuns = vi.fn(async () => [{ status: 'running', createdAt: new Date().toISOString() }])
    const loadPending = vi.fn(async () => 2)
    const source = { loadRuns, loadPending }
    const { result, rerender } = renderHook(
      ({ enabled }: { enabled: boolean }) => useMasterPulse(source, 60_000, enabled),
      { initialProps: { enabled: false } },
    )
    await new Promise((resolve) => setTimeout(resolve, 20))
    expect(loadRuns).not.toHaveBeenCalled()
    expect(result.current.active).toBeNull()
    expect(result.current.phase).toBe('loading')

    rerender({ enabled: true })
    await waitFor(() => expect(result.current.active).toBe(1))
    expect(result.current.pending).toBe(2)
    expect(result.current.failed).toBe(0)
    expect(result.current.phase).toBe('ready')
    expect(result.current.missing).toBeNull()
    expect(loadRuns).toHaveBeenCalledTimes(1)
  })

  it('待确认取不到时标为部分未同步，运行数据仍如实显示', async () => {
    const source = {
      loadRuns: vi.fn(async () => [{ status: 'running', createdAt: new Date().toISOString() }]),
      loadPending: vi.fn(async () => {
        throw new Error('请求失败')
      }),
    }
    const { result } = renderHook(() => useMasterPulse(source, 60_000, true))
    await waitFor(() => expect(result.current.phase).toBe('partial'))
    expect(result.current.active).toBe(1)
    expect(result.current.pending).toBeNull()
    expect(result.current.missing).toBe('pending')
    expect(result.current.errorText).toBe('请求失败')
  })

  it('两路都失败时标为 error，不拿旧数字或 0 冒充', async () => {
    const source = {
      loadRuns: vi.fn(async () => {
        throw new Error('服务暂不可用')
      }),
      loadPending: vi.fn(async () => {
        throw new Error('服务暂不可用')
      }),
    }
    const { result } = renderHook(() => useMasterPulse(source, 60_000, true))
    await waitFor(() => expect(result.current.phase).toBe('error'))
    expect(result.current.active).toBeNull()
    expect(result.current.failed).toBeNull()
    expect(result.current.pending).toBeNull()
    expect(result.current.missing).toBeNull()
    expect(result.current.errorText).toBe('服务暂不可用')
  })

  it('refresh() 立刻重读一轮，不用等轮询间隔', async () => {
    const loadRuns = vi
      .fn<() => Promise<Array<{ status?: string; createdAt?: string }>>>()
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([{ status: 'running', createdAt: new Date().toISOString() }])
    const loadPending = vi.fn(async () => 0)
    const source = { loadRuns, loadPending }
    const { result } = renderHook(() => useMasterPulse(source, 60_000, true))
    await waitFor(() => expect(result.current.phase).toBe('ready'))
    expect(result.current.active).toBe(0)
    act(() => result.current.refresh())
    await waitFor(() => expect(result.current.active).toBe(1))
    expect(loadRuns).toHaveBeenCalledTimes(2)
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
