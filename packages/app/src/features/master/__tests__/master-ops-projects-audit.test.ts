// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * Q4-01 工作台项目与运维页签补修回归：
 * 切换项目读取档案前先清掉旧档案；失败时同时清空并暴露错误，不能把上一个项目的摘要挂在当前项目下面。
 */
import { act, renderHook, waitFor } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import type { MasterRequest } from '../master-chat-types'
import {
  useMasterProjects,
  useMasterRegistryDefinitions,
  useMasterRuns,
  useMasterWorkspaceAgents,
} from '../use-master-ops'

function deferred<T>() {
  let resolve!: (value: T) => void
  const promise = new Promise<T>((res) => {
    resolve = res
  })
  return { promise, resolve }
}

describe('useMasterProjects 补修', () => {
  it('读取项目档案前清空旧摘要，失败时暴露错误且不残留旧项目摘要', async () => {
    const request = vi.fn(async (url: string, init?: { params?: { projectPath?: string } }) => {
      if (url === '/api/master/projects') {
        return {
          success: true,
          data: {
            items: [
              { path: 'C:/repo-a', name: 'repo-a' },
              { path: 'C:/repo-b', name: 'repo-b' },
            ],
          },
        }
      }
      if (url === '/api/master/projects/brief') {
        if (init?.params?.projectPath === 'C:/repo-a') {
          return {
            success: true,
            data: { name: 'repo-a', project: 'C:/repo-a', brief: 'A 项目摘要' },
          }
        }
        return { success: false, message: '档案读取失败' }
      }
      return { success: true, data: {} }
    })

    const { result } = renderHook(() => useMasterProjects(request as unknown as MasterRequest))
    await waitFor(() => expect(result.current.items).toHaveLength(2))

    let okA = false
    await act(async () => {
      const out = await result.current.loadBrief('C:/repo-a')
      okA = out.ok
    })
    expect(okA).toBe(true)
    expect(result.current.brief?.brief).toBe('A 项目摘要')

    let okB = true
    await act(async () => {
      const out = await result.current.loadBrief('C:/repo-b')
      okB = out.ok
    })
    expect(okB).toBe(false)
    expect(result.current.brief).toBeNull()
    expect(result.current.error).toBe('档案读取失败')
  })
})

describe('useMasterRegistryDefinitions 补修', () => {
  it('快速切换可用/回收站时，晚到的旧请求不覆盖当前视图的数据', async () => {
    let resolveActive: ((value: unknown) => void) | undefined
    const activePromise = new Promise((resolve) => {
      resolveActive = resolve
    })
    const request = vi.fn(async (url: string, init?: { params?: { status?: string } }) => {
      if (url !== '/api/agent-registry/definitions') return { success: true, data: {} }
      if (init?.params?.status === 'deleted') {
        return {
          success: true,
          data: { items: [{ id: 'del-1', name: 'deleted-agent', status: 'deleted' }] },
        }
      }
      return activePromise
    })

    const { result, rerender } = renderHook(
      ({ view }: { view: 'active' | 'deleted' }) =>
        useMasterRegistryDefinitions(request as unknown as MasterRequest, view),
      { initialProps: { view: 'active' as 'active' | 'deleted' } },
    )
    rerender({ view: 'deleted' })
    await waitFor(() => expect(result.current.loading).toBe(false))
    expect(result.current.items.map((item) => item.id)).toEqual(['del-1'])

    await act(async () => {
      resolveActive?.({
        success: true,
        data: { items: [{ id: 'act-1', name: 'active-agent', status: 'active' }] },
      })
      await activePromise
    })
    expect(result.current.items.map((item) => item.id)).toEqual(['del-1'])
  })

  it('可用视图下克隆会即时插入新定义', async () => {
    const request = vi.fn(async (url: string) => {
      if (url === '/api/agent-registry/definitions') {
        return {
          success: true,
          data: { items: [{ id: 'act-1', name: 'active-agent', status: 'active' }] },
        }
      }
      if (url.endsWith('/clone')) {
        return {
          success: true,
          data: { id: 'act-2', name: 'active-copy', displayName: '副本', status: 'active' },
        }
      }
      return { success: true, data: {} }
    })

    const { result } = renderHook(() =>
      useMasterRegistryDefinitions(request as unknown as MasterRequest, 'active'),
    )
    await waitFor(() => expect(result.current.items).toHaveLength(1))

    let ok = false
    await act(async () => {
      ok = (await result.current.clone('act-1')).ok
    })
    expect(ok).toBe(true)
    expect(result.current.items.map((item) => item.id)).toEqual(['act-2', 'act-1'])
  })

  it('克隆期间切到回收站：晚到的克隆结果不混入回收站列表', async () => {
    const clonePending = deferred<unknown>()
    const request = vi.fn(async (url: string, init?: { params?: { status?: string } }) => {
      if (url === '/api/agent-registry/definitions') {
        if (init?.params?.status === 'deleted') {
          return {
            success: true,
            data: { items: [{ id: 'del-1', name: 'deleted-agent', status: 'deleted' }] },
          }
        }
        return {
          success: true,
          data: { items: [{ id: 'act-1', name: 'active-agent', status: 'active' }] },
        }
      }
      if (url.endsWith('/clone')) return clonePending.promise
      return { success: true, data: {} }
    })

    const { result, rerender } = renderHook(
      ({ view }: { view: 'active' | 'deleted' }) =>
        useMasterRegistryDefinitions(request as unknown as MasterRequest, view),
      { initialProps: { view: 'active' as 'active' | 'deleted' } },
    )
    await waitFor(() => expect(result.current.items.map((item) => item.id)).toEqual(['act-1']))

    let clonePromise: Promise<{ ok: boolean }> | undefined
    act(() => {
      clonePromise = result.current.clone('act-1')
    })
    rerender({ view: 'deleted' })
    await waitFor(() => expect(result.current.items.map((item) => item.id)).toEqual(['del-1']))

    await act(async () => {
      clonePending.resolve({
        success: true,
        data: { id: 'act-2', name: 'active-copy', displayName: '副本', status: 'active' },
      })
      const out = await clonePromise
      expect(out?.ok).toBe(true)
    })
    await waitFor(() => expect(result.current.loading).toBe(false))
    expect(result.current.items.map((item) => item.id)).toEqual(['del-1'])
  })
})

describe('并发响应守卫补修', () => {
  it('同时读取两个项目档案时，晚到的旧项目响应不覆盖当前项目摘要', async () => {
    const briefA = deferred<unknown>()
    const request = vi.fn(async (url: string, init?: { params?: { projectPath?: string } }) => {
      if (url === '/api/master/projects') {
        return {
          success: true,
          data: {
            items: [
              { path: 'C:/repo-a', name: 'repo-a' },
              { path: 'C:/repo-b', name: 'repo-b' },
            ],
          },
        }
      }
      if (url === '/api/master/projects/brief') {
        if (init?.params?.projectPath === 'C:/repo-a') return briefA.promise
        return {
          success: true,
          data: { name: 'repo-b', project: 'C:/repo-b', brief: 'B 项目摘要' },
        }
      }
      return { success: true, data: {} }
    })

    const { result } = renderHook(() => useMasterProjects(request as unknown as MasterRequest))
    await waitFor(() => expect(result.current.items).toHaveLength(2))

    let first: Promise<{ ok: boolean }> | undefined
    await act(async () => {
      first = result.current.loadBrief('C:/repo-a')
      const outB = await result.current.loadBrief('C:/repo-b')
      expect(outB.ok).toBe(true)
    })
    expect(result.current.brief?.brief).toBe('B 项目摘要')

    await act(async () => {
      briefA.resolve({
        success: true,
        data: { name: 'repo-a', project: 'C:/repo-a', brief: 'A 项目摘要' },
      })
      const outA = await first
      expect(outA?.ok).toBe(false)
    })
    expect(result.current.brief?.brief).toBe('B 项目摘要')
    expect(result.current.error).toBe('')
  })

  it('编辑详情并发加载时，旧条目的晚到响应被丢弃', async () => {
    const detailA = deferred<unknown>()
    const detailB = deferred<unknown>()
    const request = vi.fn(async (url: string) => {
      if (url === '/api/agent-registry/unified') {
        return {
          success: true,
          data: { items: [{ id: 'a', source: 'workspace', name: 'A' }] },
        }
      }
      if (url === '/api/agents/a') return detailA.promise
      if (url === '/api/agents/b') return detailB.promise
      return { success: true, data: {} }
    })

    const { result } = renderHook(() =>
      useMasterWorkspaceAgents(request as unknown as MasterRequest),
    )
    await waitFor(() => expect(result.current.items).toHaveLength(1))

    let first: Promise<unknown> | undefined
    let second: Promise<unknown> | undefined
    act(() => {
      first = result.current.loadDetail('a')
    })
    act(() => {
      second = result.current.loadDetail('b')
    })
    expect(result.current.detailBusyId).toBe('b')

    let outB: unknown
    await act(async () => {
      detailB.resolve({ success: true, data: { name: 'B' } })
      outB = await second
    })
    expect((outB as { name?: string } | null)?.name).toBe('B')
    expect(result.current.detailBusyId).toBe('')

    await act(async () => {
      detailA.resolve({ success: true, data: { name: 'A' } })
      expect(await first).toBeNull()
    })
    expect(result.current.error).toBe('')
  })

  it('运行列表的晚到旧响应不覆盖较新的刷新结果', async () => {
    const staleRuns = deferred<unknown>()
    let runsCalls = 0
    const request = vi.fn(async (url: string) => {
      if (url === '/api/agent-registry/runs') {
        runsCalls++
        if (runsCalls === 1) return { success: true, data: { items: [{ id: 'initial' }] } }
        if (runsCalls === 2) return staleRuns.promise
        return { success: true, data: { items: [{ id: 'fresh' }] } }
      }
      return { success: true, data: {} }
    })

    const { result } = renderHook(() => useMasterRuns(request as unknown as MasterRequest))
    await waitFor(() => expect(result.current.items.map((item) => item.id)).toEqual(['initial']))

    let firstRefresh: Promise<void> | undefined
    await act(async () => {
      firstRefresh = result.current.refresh()
      await result.current.refresh()
    })
    expect(result.current.items.map((item) => item.id)).toEqual(['fresh'])

    await act(async () => {
      staleRuns.resolve({ success: true, data: { items: [{ id: 'stale' }] } })
      await firstRefresh
    })
    expect(result.current.items.map((item) => item.id)).toEqual(['fresh'])
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
