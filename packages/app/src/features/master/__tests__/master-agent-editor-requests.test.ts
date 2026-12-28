// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 移动端智能体编辑请求层回归（2026-12-17）。
 *
 * 锁三件事：详情读全高级字段与策略原值；保存按 Web 口径合并策略键并解析
 * 工具/技能；版本历史与回滚（含 428 需要审批）不走样。
 */
import { describe, expect, it } from 'vitest'

import {
  fetchDefinitionVersions,
  patchDefinitionDraft,
  readDefinitionDraft,
  rollbackDefinitionVersion,
} from '../master-agents-requests'
import type { MasterAgentDraft } from '../master-agents-types'
import type { MasterRequest } from '../use-master-chat'

const DRAFT: MasterAgentDraft = {
  displayName: '内容策划',
  description: '写脚本',
  systemPrompt: '你是策划',
  model: 'ollama/qwen3.5:4b',
  temperature: '0.4',
  isDispatchable: true,
  role: 'coder',
  concurrency: '9',
  maxTurns: '120',
  permissionMode: 'plan',
  memoryEnabled: false,
  tools: 'web_search，read_file，web_search',
  skills: 'pdf, sheet',
}

function makeRequest(handler: (url: string, init?: Parameters<MasterRequest>[1]) => unknown) {
  const calls: Array<{ url: string; method: string; body?: Record<string, unknown> }> = []
  const request = (async (url: string, init?: Parameters<MasterRequest>[1]) => {
    const method = init?.method ?? 'GET'
    const body = init?.body ? (JSON.parse(String(init.body)) as Record<string, unknown>) : undefined
    calls.push({ url, method, body })
    return handler(url, init)
  }) as unknown as MasterRequest
  return { request, calls }
}

describe('readDefinitionDraft 高级字段', () => {
  it('读回角色/并发/轮次/权限/记忆/工具/技能与策略原值', async () => {
    const { request } = makeRequest(() => ({
      success: true,
      data: {
        id: 'def-1',
        displayName: '内容策划',
        description: '写脚本',
        systemPrompt: '你是策划',
        model: 'ollama/qwen3.5:4b',
        temperature: 0.4,
        isDispatchable: true,
        role: 'coder',
        concurrencyLimit: 3,
        budget: { maxTurns: 12, timeout_s: 90 },
        permissions: { mode: 'plan', sandbox: true },
        memoryPolicy: { enabled: false, keepTurns: 4 },
        tools: ['web_search', 'read_file'],
        skills: ['pdf'],
        version: 7,
      },
    }))
    const snapshot = await readDefinitionDraft(request, 'def-1')
    expect(snapshot.ok).toBe(true)
    if (!snapshot.ok) return
    expect(snapshot.value.version).toBe(7)
    expect(snapshot.value.draft).toMatchObject({
      role: 'coder',
      concurrency: '3',
      maxTurns: '12',
      permissionMode: 'plan',
      memoryEnabled: false,
      tools: 'web_search，read_file',
      skills: 'pdf',
    })
    expect(snapshot.value.extras).toEqual({
      budget: { maxTurns: 12, timeout_s: 90 },
      permissions: { mode: 'plan', sandbox: true },
      memoryPolicy: { enabled: false, keepTurns: 4 },
    })
  })
})

describe('patchDefinitionDraft 高级字段', () => {
  it('合并策略键、保留未知键、夹紧并发与轮次，并拆分工具/技能', async () => {
    const { request, calls } = makeRequest(() => ({ success: true, data: {} }))
    const outcome = await patchDefinitionDraft(request, 'def-1', 7, DRAFT, {
      budget: { timeout_s: 90 },
      permissions: { sandbox: true },
      memoryPolicy: { keepTurns: 4 },
    })
    expect(outcome.ok).toBe(true)
    expect(calls[0].method).toBe('PATCH')
    expect(calls[0].body).toMatchObject({
      ifVersion: 7,
      role: 'coder',
      concurrencyLimit: 8,
      budget: { timeout_s: 90, maxTurns: 100 },
      permissions: { sandbox: true, mode: 'plan' },
      memoryPolicy: { keepTurns: 4, enabled: false },
      tools: ['web_search', 'read_file'],
      skills: ['pdf', 'sheet'],
    })
    // 重复工具名在解析阶段已去掉
    expect((calls[0].body?.tools as string[]).length).toBe(2)
  })

  it('留空轮次/权限且开启记忆时删掉对应键，回落默认策略', async () => {
    const { request, calls } = makeRequest(() => ({ success: true, data: {} }))
    const outcome = await patchDefinitionDraft(
      request,
      'def-1',
      2,
      {
        ...DRAFT,
        maxTurns: '',
        permissionMode: '',
        memoryEnabled: true,
        concurrency: '0',
      },
      {
        budget: { maxTurns: 9, timeout_s: 60 },
        permissions: { mode: 'default', sandbox: true },
        memoryPolicy: { enabled: false, keepTurns: 3 },
      },
    )
    expect(outcome.ok).toBe(true)
    expect(calls[0].body).toMatchObject({
      concurrencyLimit: 2,
      budget: { timeout_s: 60 },
      permissions: { sandbox: true },
      memoryPolicy: { keepTurns: 3 },
    })
    expect(calls[0].body).not.toHaveProperty('budget.maxTurns')
  })

  it('428 视为需要审批并回人话，不冒充普通失败', async () => {
    const { request } = makeRequest(() => ({ success: false, status: 428, message: '需要审批' }))
    const outcome = await patchDefinitionDraft(request, 'def-1', 2, DRAFT)
    expect(outcome.ok).toBe(false)
    if (!outcome.ok) expect(outcome.message).toContain('需要审批')
  })
})

describe('版本历史与回滚', () => {
  it('版本历史原样返回 items，失败给可读回执', async () => {
    const { request } = makeRequest((url) =>
      url.includes('/versions')
        ? {
            success: true,
            data: {
              items: [{ version: 2, changeSummary: '改提示词', createdAt: '2026-12-17T01:00:00Z' }],
            },
          }
        : { success: true, data: {} },
    )
    const result = await fetchDefinitionVersions(request, 'def-1')
    expect(result.ok).toBe(true)
    expect(result.items).toEqual([
      { version: 2, changeSummary: '改提示词', createdAt: '2026-12-17T01:00:00Z' },
    ])
  })

  it('回滚携带 ifVersion 与目标版本；428 明确告知需要审批', async () => {
    const { request, calls } = makeRequest(() => ({ success: true, data: {} }))
    const ok = await rollbackDefinitionVersion(request, 'def-1', 5, 2)
    expect(ok.ok).toBe(true)
    expect(calls[0].url).toContain('/definitions/def-1/rollback')
    expect(calls[0].body).toMatchObject({ ifVersion: 5, targetVersion: 2 })

    const approval = makeRequest(() => ({ success: false, status: 428, message: '需要审批' }))
    const blocked = await rollbackDefinitionVersion(approval.request, 'def-1', 5, 2)
    expect(blocked).toEqual({
      ok: false,
      requiresApproval: true,
      message: '这次回滚需要审批：回到对话里跟总管说一声，或在「待你确认」里处理。',
    })
  })
})
