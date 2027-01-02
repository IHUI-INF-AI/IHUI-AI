// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * RN 总管工作台工具包数据层（2027-01-02 Y1-Q4-01）：list/search/schema/call 都打
 * `/api/master/tool-pack`，失败保留错误信息，不把失败伪装成空结果。
 */
import { act, renderHook, waitFor } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

import type { MasterRequest } from '../master-chat-types'
import { useMasterToolPack } from '../use-master-tools'

describe('useMasterToolPack', () => {
  it('拉目录、搜索、看参数结构并显式调用工具', async () => {
    const request = vi.fn(async (_url: string, init?: { body?: string }) => {
      const body = JSON.parse(init?.body ?? '{}') as {
        action: string
        query?: string
        tool?: string
      }
      if (body.action === 'list') {
        return {
          success: true,
          data: {
            packs: { code: { count: 2, tools: ['run_command', 'write_file'] } },
            all: { count: 42 },
          },
        }
      }
      if (body.action === 'search') {
        return {
          success: true,
          data: {
            total: 1,
            tools: [{ tool: 'run_command', packs: ['code'], description: '执行命令' }],
          },
        }
      }
      if (body.action === 'schema') {
        return {
          success: true,
          data: {
            tool: {
              name: body.tool,
              description: '执行命令',
              input_schema: { type: 'object', required: ['command'] },
            },
          },
        }
      }
      return { success: true, data: { ok: true, output: 'done' } }
    })

    const { result } = renderHook(() => useMasterToolPack(request as unknown as MasterRequest))
    await waitFor(() => expect(result.current.loading).toBe(false))
    expect(result.current.packs).toEqual([
      { name: 'code', count: 2, tools: ['run_command', 'write_file'] },
    ])
    expect(result.current.total).toBe(42)
    expect(request).toHaveBeenCalledWith('/api/master/tool-pack', {
      method: 'POST',
      body: JSON.stringify({ action: 'list' }),
    })

    await act(async () => {
      await result.current.search('命令')
    })
    expect(result.current.searchItems).toEqual([
      { tool: 'run_command', packs: ['code'], description: '执行命令' },
    ])
    expect(result.current.searchTotal).toBe(1)

    await act(async () => {
      await result.current.loadSchema({ tool: 'run_command' })
    })
    expect(result.current.schemaTool).toMatchObject({
      name: 'run_command',
      description: '执行命令',
      inputSchema: { required: ['command'] },
    })

    let outcome: Awaited<ReturnType<typeof result.current.runCall>> | undefined
    await act(async () => {
      outcome = await result.current.runCall('run_command', { command: 'pwd' })
    })
    expect(outcome).toEqual({ ok: true, value: { ok: true, output: 'done' } })
    expect(result.current.callResult).toEqual({ ok: true, output: 'done' })
    expect(request).toHaveBeenLastCalledWith('/api/master/tool-pack', {
      method: 'POST',
      body: JSON.stringify({ action: 'call', tool: 'run_command', arguments: { command: 'pwd' } }),
    })
  })

  it('旧搜索响应晚到时不覆盖新结果，新调用开始先清空上一次旧结果', async () => {
    const pending: Array<{
      action: string
      query?: string
      tool?: string
      resolve: (value: unknown) => void
    }> = []
    const request = vi.fn((_url: string, init?: { body?: string }) => {
      const body = JSON.parse(init?.body ?? '{}') as {
        action: string
        query?: string
        tool?: string
      }
      return new Promise((resolve) => {
        pending.push({ ...body, resolve })
      })
    })
    const { result } = renderHook(() => useMasterToolPack(request as unknown as MasterRequest))
    await waitFor(() => expect(pending).toHaveLength(1))
    await act(async () => {
      pending[0].resolve({ success: true, data: { packs: {}, all: { count: 0 } } })
    })
    await waitFor(() => expect(result.current.loading).toBe(false))

    let slowSearch: Promise<void> = Promise.resolve()
    act(() => {
      slowSearch = result.current.search('旧词')
    })
    await waitFor(() => expect(pending).toHaveLength(2))
    let fastSearch: Promise<void> = Promise.resolve()
    act(() => {
      fastSearch = result.current.search('新词')
    })
    await waitFor(() => expect(pending).toHaveLength(3))
    await act(async () => {
      pending[2].resolve({
        success: true,
        data: { total: 1, tools: [{ tool: 'new_tool', packs: [], description: '新' }] },
      })
      await fastSearch
    })
    expect(result.current.searchItems[0]?.tool).toBe('new_tool')
    expect(result.current.searching).toBe(false)

    await act(async () => {
      pending[1].resolve({
        success: true,
        data: { total: 1, tools: [{ tool: 'old_tool', packs: [], description: '旧' }] },
      })
      await slowSearch
    })
    expect(result.current.searchItems[0]?.tool).toBe('new_tool')

    let firstCall: Promise<unknown> = Promise.resolve()
    act(() => {
      firstCall = result.current.runCall('run_command', { command: 'pwd' })
    })
    await waitFor(() => expect(pending).toHaveLength(4))
    await act(async () => {
      pending[3].resolve({ success: true, data: { ok: true, output: '旧结果' } })
      await firstCall
    })
    expect(result.current.callResult).toEqual({ ok: true, output: '旧结果' })

    let secondCall: Promise<unknown> = Promise.resolve()
    act(() => {
      secondCall = result.current.runCall('run_command', { command: 'ls' })
    })
    await waitFor(() => expect(pending).toHaveLength(5))
    expect(result.current.callResult).toBeNull()
    await act(async () => {
      pending[4].resolve({ success: true, data: { ok: true, output: '新结果' } })
      await secondCall
    })
    expect(result.current.callResult).toEqual({ ok: true, output: '新结果' })
  })

  it('搜索空词本地拦下，调用被拒时保留失败原因', async () => {
    const request = vi.fn(async () => ({
      success: false,
      message: '当前角色不能调用这个工具',
    }))
    const { result } = renderHook(() => useMasterToolPack(request as unknown as MasterRequest))

    await act(async () => {
      await result.current.search('   ')
    })
    expect(result.current.searchError).toBeTruthy()
    expect(request).not.toHaveBeenCalledWith(
      '/api/master/tool-pack',
      expect.objectContaining({ body: expect.stringContaining('"action":"search"') }),
    )

    let outcome: Awaited<ReturnType<typeof result.current.runCall>> | undefined
    await act(async () => {
      outcome = await result.current.runCall('run_command', {})
    })
    expect(outcome).toEqual({ ok: false, message: '当前角色不能调用这个工具' })
    expect(result.current.callError).toBe('当前角色不能调用这个工具')
    expect(result.current.callResult).toBeNull()
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
