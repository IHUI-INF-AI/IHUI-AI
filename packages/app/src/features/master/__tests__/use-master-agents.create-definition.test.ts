// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 「新建智能体」回归（2026-12-09）。
 *
 * 移动端新增能力，与 Web 面板同一条后端：POST /api/agent-registry/definitions。
 * 这组用例量三件事：
 *  - 机器名（name）由 shared 的 masterAgentSlug 生成，形如 `agent-<hash36>-<4位>`；
 *  - 缺省语义与 Web 对齐：role=custom、scope=personal、tools/skills 空数组；
 *  - 失败不重拉清单：错误留在 createError 上，用户改名即可重试。
 */
import { act, renderHook } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import { useMasterAgents } from '../use-master-agents'
import type { MasterRequest } from '../use-master-chat'

interface Recorded {
  url: string
  method: string
  body?: Record<string, unknown>
}

function makeRequest(overrides: { createOk?: boolean } = {}) {
  const calls: Recorded[] = []
  const request = (async (url: string, init?: Parameters<MasterRequest>[1]) => {
    const method = init?.method ?? 'GET'
    const body = init?.body ? (JSON.parse(String(init.body)) as Record<string, unknown>) : undefined
    calls.push({ url, method, body })
    if (url.endsWith('/api/agent-registry/unified')) {
      return { success: true, data: { items: [] } }
    }
    if (url.endsWith('/api/agent-registry/definitions') && method === 'POST') {
      if (overrides.createOk === false) {
        return { success: false, message: '名字撞了，换个名字。' }
      }
      return { success: true, data: { id: 'def-new' } }
    }
    return { success: true, data: { items: [] } }
  }) as unknown as MasterRequest
  return { request, calls }
}

describe('useMasterAgents.createDefinition', () => {
  it('POST 到注册表 definitions：机器名 agent- 前缀、缺省 role=custom/scope=personal，成功后重拉清单', async () => {
    const { request, calls } = makeRequest()
    const { result } = renderHook(() => useMasterAgents({ request }))

    let res = { ok: false }
    await act(async () => {
      res = await result.current.createDefinition({
        displayName: '周报助手',
        description: '写周报',
      })
    })
    expect(res.ok).toBe(true)

    const post = calls.find(
      (call) => call.method === 'POST' && call.url.endsWith('/api/agent-registry/definitions'),
    )
    expect(post).toBeTruthy()
    expect(String(post!.body?.name)).toMatch(/^agent-[a-z0-9]+-[a-z0-9]+$/)
    expect(post!.body?.displayName).toBe('周报助手')
    expect(post!.body?.description).toBe('写周报')
    expect(post!.body?.role).toBe('custom')
    expect(post!.body?.scope).toBe('personal')
    expect(post!.body?.teamId).toBeNull()
    expect(post!.body?.tools).toEqual([])
    expect(post!.body?.skills).toEqual([])
    expect(calls.some((call) => call.url.endsWith('/api/agent-registry/unified'))).toBe(true)
  })

  it('空显示名不发请求，直接返回失败并给出可读提示', async () => {
    const { request, calls } = makeRequest()
    const { result } = renderHook(() => useMasterAgents({ request }))

    let res = { ok: true }
    await act(async () => {
      res = await result.current.createDefinition({ displayName: '   ' })
    })
    expect(res.ok).toBe(false)
    expect(calls.filter((call) => call.method === 'POST')).toHaveLength(0)
    expect(result.current.createError).toContain('名字')
  })

  it('服务端拒绝时把回执留在 createError，不重拉清单', async () => {
    const { request, calls } = makeRequest({ createOk: false })
    const { result } = renderHook(() => useMasterAgents({ request }))

    let res = { ok: true }
    await act(async () => {
      res = await result.current.createDefinition({ displayName: '撞名助手' })
    })
    expect(res.ok).toBe(false)
    expect(result.current.createError).toContain('换个名字')
    expect(calls.some((call) => call.url.endsWith('/api/agent-registry/unified'))).toBe(false)
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
