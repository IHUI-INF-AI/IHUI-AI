// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 总管记忆数据层的跨端 parity 补修回归：
 * 1. 引擎四层与旧库同 scope 并存时，分组 key/状态互不覆盖，忘记只作用于来源命中的那一组；
 * 2. 改写接口回传 noise=false 时旧空话标记要清掉，不能残留；
 * 3. 引擎层失败但旧库仍有数据时，错误必须显示，不能静默降级成“只有旧库”。
 */
import { act, renderHook, waitFor } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import type { MasterRequest } from '../master-chat-types'
import { useMasterMemory } from '../use-master-memory'

function deferred<T>() {
  let resolve!: (value: T) => void
  const promise = new Promise<T>((res) => {
    resolve = res
  })
  return { promise, resolve }
}

describe('useMasterMemory 补修', () => {
  it('同 scope 的引擎与旧库分组独立，忘记引擎条目不会误删旧库分组', async () => {
    const calls: Array<{ url: string; method: string }> = []
    const request = vi.fn(async (url: string, init?: { method?: string }) => {
      const method = init?.method ?? 'GET'
      calls.push({ url, method })
      if (url === '/api/memory/layers?limit=100') {
        return {
          success: true,
          data: {
            layers: [
              {
                key: 'user',
                label: '用户画像',
                hint: '引擎维护的长期画像',
                total: 1,
                items: [{ id: 'e1', text: '引擎画像' }],
              },
            ],
          },
        }
      }
      if (url === '/api/memory') {
        return { success: true, data: { entries: [{ id: 'l1', text: '旧库画像', scope: 'user' }] } }
      }
      if (method === 'DELETE') return { success: true, data: {} }
      return { success: true, data: {} }
    })

    const { result } = renderHook(() => useMasterMemory(request as unknown as MasterRequest))
    await waitFor(() => expect(result.current.groups).toHaveLength(2))
    expect(result.current.groups.map((group) => group.key)).toEqual(['engine:user', 'legacy:user'])

    let ok = false
    await act(async () => {
      ok = await result.current.forget('user', 'user', 'e1')
    })
    expect(ok).toBe(true)
    expect(calls).toContainEqual({ url: '/api/memory/layers/user/e1', method: 'DELETE' })
    expect(result.current.groups.map((group) => group.key)).toEqual(['legacy:user'])
    expect(result.current.groups[0]?.items.map((item) => item.id)).toEqual(['l1'])
  })

  it('改写返回 noise=false 时清除旧空话标记', async () => {
    const request = vi.fn(async (url: string, init?: { method?: string }) => {
      if (url === '/api/memory/layers?limit=100') {
        return {
          success: true,
          data: {
            layers: [
              {
                key: 'semantic',
                label: '语义记忆',
                total: 1,
                items: [{ id: 's1', text: '旧内容', noise: true }],
              },
            ],
          },
        }
      }
      if (url === '/api/memory') return { success: true, data: { entries: [] } }
      if (url.startsWith('/api/memory/layers/semantic/s1') && init?.method === 'PATCH') {
        return { success: true, data: { noise: false } }
      }
      return { success: true, data: {} }
    })

    const { result } = renderHook(() => useMasterMemory(request as unknown as MasterRequest))
    await waitFor(() => expect(result.current.groups).toHaveLength(1))
    expect(result.current.groups[0]?.items[0]?.noise).toBe(true)

    let ok = false
    await act(async () => {
      ok = await result.current.update('semantic', 's1', '新内容')
    })
    expect(ok).toBe(true)
    const item = result.current.groups[0]?.items[0]
    expect(item?.text).toBe('新内容')
    expect(item?.noise).toBe(false)
  })

  it('引擎层失败但旧库有数据时仍显示错误', async () => {
    const request = vi.fn(async (url: string) => {
      if (url === '/api/memory/layers?limit=100') {
        return { success: false, message: '引擎记忆读取失败' }
      }
      if (url === '/api/memory') {
        return { success: true, data: { entries: [{ id: 'l1', text: '旧库画像', scope: 'user' }] } }
      }
      return { success: true, data: {} }
    })

    const { result } = renderHook(() => useMasterMemory(request as unknown as MasterRequest))
    await waitFor(() => expect(result.current.loading).toBe(false))
    expect(result.current.groups).toHaveLength(1)
    expect(result.current.error).toBe('引擎记忆读取失败')
  })

  it('并发刷新时晚到的旧响应不覆盖较新的记忆列表', async () => {
    const staleLayers = deferred<unknown>()
    let layerCalls = 0
    const request = vi.fn(async (url: string) => {
      if (url === '/api/memory/layers?limit=100') {
        layerCalls++
        if (layerCalls === 1) {
          return {
            success: true,
            data: {
              layers: [
                {
                  key: 'semantic',
                  label: '语义记忆',
                  total: 1,
                  items: [{ id: 'base', text: '初始' }],
                },
              ],
            },
          }
        }
        if (layerCalls === 2) return staleLayers.promise
        return {
          success: true,
          data: {
            layers: [
              {
                key: 'semantic',
                label: '语义记忆',
                total: 1,
                items: [{ id: 'fresh', text: '新数据' }],
              },
            ],
          },
        }
      }
      if (url === '/api/memory') return { success: true, data: { entries: [] } }
      return { success: true, data: {} }
    })

    const { result } = renderHook(() => useMasterMemory(request as unknown as MasterRequest))
    await waitFor(() => expect(result.current.groups).toHaveLength(1))
    expect(result.current.groups[0]?.items[0]?.text).toBe('初始')

    let firstRefresh: Promise<void> | undefined
    await act(async () => {
      firstRefresh = result.current.refresh()
      await result.current.refresh()
    })
    expect(result.current.groups[0]?.items[0]?.text).toBe('新数据')

    await act(async () => {
      staleLayers.resolve({
        success: true,
        data: {
          layers: [
            {
              key: 'semantic',
              label: '语义记忆',
              total: 1,
              items: [{ id: 'stale', text: '旧数据' }],
            },
          ],
        },
      })
      await firstRefresh
    })
    expect(result.current.groups[0]?.items[0]?.text).toBe('新数据')
  })

  it('改写回执未带 noise 字段时保留原空话标记', async () => {
    const request = vi.fn(async (url: string, init?: { method?: string }) => {
      if (url === '/api/memory/layers?limit=100') {
        return {
          success: true,
          data: {
            layers: [
              {
                key: 'semantic',
                label: '语义记忆',
                total: 1,
                items: [{ id: 's1', text: '旧内容', noise: true }],
              },
            ],
          },
        }
      }
      if (url === '/api/memory') return { success: true, data: { entries: [] } }
      if (url.startsWith('/api/memory/layers/semantic/s1') && init?.method === 'PATCH') {
        return { success: true, data: {} }
      }
      return { success: true, data: {} }
    })

    const { result } = renderHook(() => useMasterMemory(request as unknown as MasterRequest))
    await waitFor(() => expect(result.current.groups).toHaveLength(1))
    let ok = false
    await act(async () => {
      ok = await result.current.update('semantic', 's1', '新内容')
    })
    expect(ok).toBe(true)
    expect(result.current.groups[0]?.items[0]?.text).toBe('新内容')
    expect(result.current.groups[0]?.items[0]?.noise).toBe(true)
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
