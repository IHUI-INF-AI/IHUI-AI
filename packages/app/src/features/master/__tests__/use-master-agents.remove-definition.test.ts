// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 「删定义」三步链回归（2026-12-06）。
 *
 * Web 面板删一条智能体定义走的是预检 → 建审批单 → 带机器名批准这三步，
 * 少一步后端都会拒。这组用例量三件事：
 *  - 三步按序发生，且批准带的 typedName 是**机器名**（拿显示名会被后端拒）；
 *  - 任何一步失败就停在那一步，不继续往下打（不会出现"预检没过却建了审批单"）；
 *  - 成功后本地把这一行摘掉，不整表重拉。
 */
import { act, renderHook, waitFor } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

import { useMasterAgents } from '../use-master-agents'
import type { MasterRequest } from '../use-master-chat'

interface Recorded {
  url: string
  method: string
  body?: Record<string, unknown>
}

function makeRequest(
  overrides: {
    precheckToken?: string | null
    approvalId?: string | null
    approveOk?: boolean
  } = {},
) {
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
              name: 'content-planner',
              displayName: '内容策划助手',
              actions: ['chat', 'delete'],
            },
            { id: 'ws-1', source: 'workspace', name: '上架机器人', actions: ['open', 'delete'] },
          ],
        },
      }
    }
    if (url.endsWith('/definitions/def-1') && method === 'GET') {
      return {
        success: true,
        data: {
          id: 'def-1',
          name: 'content-planner',
          displayName: '内容策划助手',
          version: 3,
        },
      }
    }
    if (url.endsWith('/precheck-delete')) {
      if (overrides.precheckToken === null) {
        return { success: false, message: '有正在跑的任务，先停掉再删。' }
      }
      return { success: true, data: { precheckToken: overrides.precheckToken ?? 'pc-1' } }
    }
    if (url.endsWith('/definitions/def-1') && method === 'DELETE') {
      if (overrides.approvalId === null) {
        return { success: false, message: '审批单没建起来。' }
      }
      return { success: true, data: { approvalId: overrides.approvalId ?? 'a-1' } }
    }
    if (url.endsWith('/approvals/a-1/approve')) {
      return overrides.approveOk === false
        ? { success: false, message: '名字对不上，没批准。' }
        : { success: true, data: {} }
    }
    return { success: true, data: { items: [] } }
  }) as unknown as MasterRequest
  return { request, calls }
}

describe('useMasterAgents.removeDefinition', () => {
  it('按预检 → 审批单 → 批准的顺序走完，批准的 typedName 是机器名，成功后本地摘行', async () => {
    const { request, calls } = makeRequest()
    const { result } = renderHook(() => useMasterAgents({ request }))

    await act(async () => {
      await result.current.refresh()
    })
    expect(result.current.items).toHaveLength(2)

    let ok = false
    await act(async () => {
      ok = await result.current.removeDefinition('def-1')
    })
    expect(ok).toBe(true)

    const ordered = calls
      .filter((call) => !call.url.endsWith('/unified'))
      .map((call) => `${call.method} ${call.url}`)
    expect(ordered).toEqual([
      'GET /api/agent-registry/definitions/def-1',
      'POST /api/agent-registry/definitions/def-1/precheck-delete',
      'DELETE /api/agent-registry/definitions/def-1',
      'POST /api/agent-registry/approvals/a-1/approve',
    ])

    const approve = calls.find((call) => call.url.endsWith('/approvals/a-1/approve'))
    expect(approve?.body).toMatchObject({ typedName: 'content-planner' })

    await waitFor(() => {
      expect(result.current.items.map((item) => item.id)).toEqual(['ws-1'])
    })
    expect(result.current.definitionDeletingId).toBeNull()
  })

  it('预检没过就停住，不继续建审批单', async () => {
    const { request, calls } = makeRequest({ precheckToken: null })
    const { result } = renderHook(() => useMasterAgents({ request }))

    let ok = true
    await act(async () => {
      ok = await result.current.removeDefinition('def-1')
    })
    expect(ok).toBe(false)
    expect(calls.some((call) => call.method === 'DELETE')).toBe(false)
    expect(calls.some((call) => call.url.endsWith('/approve'))).toBe(false)
    // 后端预检给的人话原样透出（比前端另编一句"预检失败"更有用）
    expect(result.current.definitionDeleteError).toContain('先停掉')
  })

  it('批准失败时保留原行并给出回执，不假装删掉', async () => {
    const { request } = makeRequest({ approveOk: false })
    const { result } = renderHook(() => useMasterAgents({ request }))

    await act(async () => {
      await result.current.refresh()
    })

    let ok = true
    await act(async () => {
      ok = await result.current.removeDefinition('def-1')
    })
    expect(ok).toBe(false)
    expect(result.current.definitionDeleteError).toContain('名字')
    expect(result.current.items).toHaveLength(2)
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
