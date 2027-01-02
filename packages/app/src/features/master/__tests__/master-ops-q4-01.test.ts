// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { createElement } from 'react'
import { act, renderHook, waitFor } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

import { renameSessionById } from '../master-chat-feed'
import { MasterTProvider, resolveMasterT } from '../master-i18n'
import { useMasterRegistryDefinitions, useMasterRuns } from '../use-master-ops'
import type { MasterRequest } from '../master-chat-types'

describe('Y1-Q4-01 总管工作台新入口', () => {
  it('会话改名走同一条 PATCH 端点，回传服务端标题', async () => {
    const request = vi.fn(async () => ({ success: true, data: { title: '巡检复盘' } }))
    const out = await renameSessionById(
      request as unknown as MasterRequest,
      '/master',
      'master-1',
      '  巡检复盘  ',
    )
    expect(out).toEqual({ ok: true, value: '巡检复盘' })
    expect(request).toHaveBeenCalledWith('/master/chat/sessions/master-1', {
      method: 'PATCH',
      body: JSON.stringify({ title: '巡检复盘' }),
    })
  })

  it('运行页签：列表、派发、查产物、取消都走对应后端入口', async () => {
    const request = vi.fn(async (url: string) => {
      if (url === '/api/agent-registry/runs') {
        return {
          success: true,
          data: { items: [{ id: 'run-1', status: 'running', goal: '巡检线上服务' }] },
        }
      }
      if (url === '/api/agent-registry/runs/run-1/artifacts') {
        return { success: true, data: { items: [{ name: 'report.md' }], count: 1 } }
      }
      if (url === '/api/master/runs/dispatch') {
        return { success: true, data: { runId: 'run-2', status: 'queued' } }
      }
      return { success: true, data: {} }
    })
    const { result } = renderHook(() => useMasterRuns(request as unknown as MasterRequest))
    await waitFor(() => expect(result.current.items).toHaveLength(1))

    let artifactsResult: Awaited<ReturnType<typeof result.current.loadArtifacts>> | undefined
    await act(async () => {
      artifactsResult = await result.current.loadArtifacts('run-1')
    })
    expect(artifactsResult?.ok).toBe(true)
    expect(result.current.artifactsByRun['run-1']?.items[0]).toEqual({ name: 'report.md' })

    let dispatchResult: Awaited<ReturnType<typeof result.current.dispatch>> | undefined
    await act(async () => {
      dispatchResult = await result.current.dispatch({ name: 'devops', goal: '巡检线上服务' })
    })
    expect(dispatchResult).toEqual({ ok: true, value: { runId: 'run-2' } })
    expect(request).toHaveBeenCalledWith('/api/master/runs/dispatch', {
      method: 'POST',
      body: JSON.stringify({ goal: '巡检线上服务', name: 'devops' }),
    })

    await act(async () => {
      const cancelResult = await result.current.cancel('run-1')
      expect(cancelResult.ok).toBe(true)
    })
    expect(request).toHaveBeenCalledWith('/api/master/runs/run-1/cancel', {
      method: 'POST',
      body: JSON.stringify({}),
    })
  })

  it('定义页签：回收站查询带 status=deleted，克隆与恢复走注册表端点', async () => {
    const request = vi.fn(async (url: string, init?: { method?: string }) => {
      if (url === '/api/agent-registry/definitions' && init?.method === 'GET') {
        return {
          success: true,
          data: {
            items: [
              {
                id: 'def-1',
                name: 'researcher',
                displayName: '调研员',
                status: 'deleted',
              },
            ],
          },
        }
      }
      if (url.endsWith('/clone')) {
        return {
          success: true,
          data: { id: 'def-2', name: 'researcher-copy', displayName: '调研员副本' },
        }
      }
      if (url.endsWith('/restore')) {
        return {
          success: true,
          data: { id: 'def-1', name: 'researcher', displayName: '调研员' },
        }
      }
      return { success: true, data: {} }
    })
    const { result } = renderHook(() =>
      useMasterRegistryDefinitions(request as unknown as MasterRequest, 'deleted'),
    )
    await waitFor(() => expect(result.current.items).toHaveLength(1))
    expect(request).toHaveBeenCalledWith('/api/agent-registry/definitions', {
      method: 'GET',
      params: { mine: 1, limit: 50, status: 'deleted' },
    })

    let cloneResult: Awaited<ReturnType<typeof result.current.clone>> | undefined
    await act(async () => {
      cloneResult = await result.current.clone('def-1')
    })
    expect(cloneResult?.ok).toBe(true)
    // 回收站视图只能看到已删除定义：克隆出来的是可用定义，不能混进回收站列表
    expect(result.current.items.map((item) => item.id)).toEqual(['def-1'])

    let restoreResult: Awaited<ReturnType<typeof result.current.restore>> | undefined
    await act(async () => {
      restoreResult = await result.current.restore('def-1')
    })
    expect(restoreResult?.ok).toBe(true)
    expect(result.current.items.find((item) => item.id === 'def-1')).toBeUndefined()
  })

  it('MasterTProvider 挂载后同步模块级翻译器，切换语言更新，卸载清理', () => {
    const first = (key: string) => `first:${key}`
    const second = (key: string) => `second:${key}`
    let active = first
    const view = renderHook(() => null, {
      wrapper: ({ children }) => createElement(MasterTProvider, { value: active, children }),
    })
    expect(resolveMasterT()('k')).toBe('first:k')
    active = second
    view.rerender()
    expect(resolveMasterT()('k')).toBe('second:k')
    view.unmount()
    expect(resolveMasterT()('k')).toBe('k')
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
