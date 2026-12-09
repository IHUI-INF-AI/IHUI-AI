// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { cleanup, renderHook, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

function jsonResponse(total: number): Response {
  return {
    ok: true,
    status: 200,
    json: async () => ({ code: 0, message: 'ok', data: { total } }),
  } as Response
}

/** 每个用例重新载入模块：hook 的计数与订阅是模块级单例，跨用例必须隔离。 */
async function importHook() {
  const mod = await import('../use-master-pending-count')
  return mod.useMasterPendingCount
}

beforeEach(() => {
  vi.resetModules()
})

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

describe('useMasterPendingCount', () => {
  // 本机多会话并行时 CPU 会打满，vitest 默认 15s 用例超时会在 renderHook 阶段误杀；
  // 断言本身仍是等同一轮 fetch 落地，放宽的只是等待窗口。
  const CASE_TIMEOUT = 30_000

  it(
    '取到 total 就返回数字',
    async () => {
      vi.stubGlobal(
        'fetch',
        vi.fn(() => Promise.resolve(jsonResponse(3))),
      )
      const useHook = await importHook()
      const { result } = renderHook(() => useHook())

      await waitFor(() => expect(result.current).toBe(3), { timeout: 10_000 })
    },
    CASE_TIMEOUT,
  )

  it(
    '取不到时是 null，不是 0',
    async () => {
      const fetchMock = vi.fn(() => Promise.reject(new Error('offline')))
      vi.stubGlobal('fetch', fetchMock)
      const useHook = await importHook()
      const { result } = renderHook(() => useHook())

      await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1), { timeout: 10_000 })
      expect(result.current).toBeNull()
    },
    CASE_TIMEOUT,
  )

  it(
    '多个订阅者共用一轮请求',
    async () => {
      const fetchMock = vi.fn(() => Promise.resolve(jsonResponse(1)))
      vi.stubGlobal('fetch', fetchMock)
      const useHook = await importHook()
      const { result } = renderHook(() => [useHook(), useHook()])

      await waitFor(() => expect(result.current[0]).toBe(1), { timeout: 10_000 })
      expect(result.current[1]).toBe(1)
      expect(fetchMock).toHaveBeenCalledTimes(1)
    },
    CASE_TIMEOUT,
  )

  it(
    '节奏判据:压着待确认 2.5s 一拍,静止或取不到 12s 一拍',
    async () => {
      const mod = await import('../use-master-pending-count')
      expect(mod.__test__.cadenceFor(3)).toBe(2_500)
      expect(mod.__test__.cadenceFor(0)).toBe(12_000)
      expect(mod.__test__.cadenceFor(null)).toBe(12_000)
    },
    CASE_TIMEOUT,
  )

  it(
    'refreshMasterPendingCount 立刻补一拍,不等下一轮',
    async () => {
      const fetchMock = vi.fn(() => Promise.resolve(jsonResponse(2)))
      vi.stubGlobal('fetch', fetchMock)
      const mod = await import('../use-master-pending-count')
      const { result } = renderHook(() => mod.useMasterPendingCount())
      await waitFor(() => expect(result.current).toBe(2), { timeout: 10_000 })
      fetchMock.mockClear()
      mod.refreshMasterPendingCount()
      await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1), { timeout: 10_000 })
    },
    CASE_TIMEOUT,
  )
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
