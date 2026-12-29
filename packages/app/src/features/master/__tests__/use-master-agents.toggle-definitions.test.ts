/** 移动端智能体批量启停：带版本号逐条调用，成功后本地更新状态、不整表重拉。 */
import { act, renderHook } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import { useMasterAgents } from '../use-master-agents'
import type { MasterRequest } from '../use-master-chat'

interface Recorded {
  url: string
  method: string
  body?: Record<string, unknown>
}

function makeRequest(overrides: { failDisableOf?: string } = {}) {
  const calls: Recorded[] = []
  const request = (async (url: string, init?: Parameters<MasterRequest>[1]) => {
    const method = init?.method ?? 'GET'
    const body = init?.body ? (JSON.parse(String(init.body)) as Record<string, unknown>) : undefined
    calls.push({ url, method, body })
    if (url.endsWith('/api/agent-registry/unified')) {
      return {
        success: true,
        data: {
          items: [
            {
              id: 'def-1',
              source: 'registry',
              name: 'planner',
              displayName: '内容策划助手',
              status: 'active',
              actions: ['chat', 'edit', 'toggle', 'delete'],
            },
            {
              id: 'def-2',
              source: 'registry',
              name: 'reviewer',
              displayName: '审稿助手',
              status: 'active',
              actions: ['chat', 'edit', 'toggle', 'delete'],
            },
            { id: 'ws-1', source: 'workspace', name: '上架机器人', status: 'published', actions: ['delete'] },
          ],
        },
      }
    }
    if (url.endsWith('/definitions/def-1') && method === 'GET') {
      return { success: true, data: { id: 'def-1', version: 3 } }
    }
    if (url.endsWith('/definitions/def-2') && method === 'GET') {
      return { success: true, data: { id: 'def-2', version: 5 } }
    }
    if (url.endsWith('/definitions/def-2/disable') && overrides.failDisableOf === 'def-2') {
      return { success: false, message: '版本冲突，请刷新后重试。' }
    }
    if (url.includes('/definitions/') && (method === 'POST')) {
      return { success: true, data: {} }
    }
    return { success: true, data: {} }
  }) as unknown as MasterRequest
  return { request, calls }
}

describe('useMasterAgents.toggleDefinitions', () => {
  it('逐条先取版本再带 ifVersion 启停，成功后只更新登记态条目状态', async () => {
    const { request, calls } = makeRequest()
    const { result } = renderHook(() => useMasterAgents({ request }))

    await act(async () => {
      await result.current.refresh()
    })
    const unifiedCallsBefore = calls.filter((c) => c.url.endsWith('/api/agent-registry/unified')).length

    let ok = false
    await act(async () => {
      ok = await result.current.toggleDefinitions(['def-1'], 'disable')
    })
    expect(ok).toBe(true)
    expect(result.current.definitionToggleError).toBe('')
    expect(calls.map((c) => `${c.method} ${c.url}`)).toEqual(
      expect.arrayContaining([
        'GET /api/agent-registry/definitions/def-1',
        'POST /api/agent-registry/definitions/def-1/disable',
      ]),
    )
    const disableCall = calls.find((c) => c.url.endsWith('/definitions/def-1/disable'))
    expect(disableCall?.body).toEqual({ ifVersion: 3 })
    expect(result.current.items.find((row) => row.id === 'def-1')?.status).toBe('disabled')
    expect(result.current.items.find((row) => row.id === 'def-2')?.status).toBe('active')
    expect(
      calls.filter((c) => c.url.endsWith('/api/agent-registry/unified')).length,
    ).toBe(unifiedCallsBefore)
  })

  it('一条失败不拖累其他条：成功项照常更新，失败原因回传并返回 false', async () => {
    const { request } = makeRequest({ failDisableOf: 'def-2' })
    const { result } = renderHook(() => useMasterAgents({ request }))

    await act(async () => {
      await result.current.refresh()
    })

    let ok = true
    await act(async () => {
      ok = await result.current.toggleDefinitions(['def-1', 'def-2'], 'disable')
    })
    expect(ok).toBe(false)
    expect(result.current.definitionToggleError).toBe('版本冲突，请刷新后重试。')
    expect(result.current.items.find((row) => row.id === 'def-1')?.status).toBe('disabled')
    expect(result.current.items.find((row) => row.id === 'def-2')?.status).toBe('active')
  })
})