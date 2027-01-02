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
import { useMasterProjects, useMasterRegistryDefinitions } from '../use-master-ops'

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
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
