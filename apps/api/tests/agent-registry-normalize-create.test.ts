// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 总管「新增智能体」补全层单测（2026-12-12）。
 *
 * 背景：主轴实测「帮我建一个智能体『打卡小助手』」时工具回
 * `agent_registry: VALIDATION_FAILED — 操作失败,请稍后重试`。
 * 直连 internal ops 逐项复现出四型脏入参：中文 name、temperature/"0.7"、
 * isDispatchable/"true"、ifVersion 混在 create 里。这些用例钉住补全与裁键行为，
 * 防止下一次改 schema 时又把「模型给的顺手值」判死。
 */
import { describe, expect, it } from 'vitest'

import {
  normalizeCreateBody,
  prepareCreateInput,
} from '../src/routes/agent-registry-internal.js'

const AGENT_NAME_PATTERN = /^[a-z0-9][a-z0-9_-]{0,31}$/

describe('normalizeCreateBody', () => {
  it('中文名挪进展示名，name 生成合法 slug', () => {
    const out = normalizeCreateBody({ name: '打卡小助手', description: '每天提醒我打卡' })
    expect(out.displayName).toBe('打卡小助手')
    expect(String(out.name)).toMatch(AGENT_NAME_PATTERN)
    expect(out.name).not.toContain('打卡')
    expect(String(out.systemPrompt)).toContain('打卡小助手')
  })

  it('给了英文 slug 就保留，只在 displayName 缺省时用 name 兜底', () => {
    const out = normalizeCreateBody({ name: 'daily-checkin', description: '提醒打卡' })
    expect(out.name).toBe('daily-checkin')
    expect(out.displayName).toBe('daily-checkin')
  })

  it('isDispatchable 字符串按语义还原', () => {
    expect(normalizeCreateBody({ name: 'a', isDispatchable: 'true' }).isDispatchable).toBe(true)
    expect(normalizeCreateBody({ name: 'a', isDispatchable: 'FALSE' }).isDispatchable).toBe(false)
    expect(normalizeCreateBody({ name: 'a', isDispatchable: 'maybe' }).isDispatchable).toBe(true)
    expect(normalizeCreateBody({ name: 'a', isDispatchable: 0 }).isDispatchable).toBe(true)
  })

  it('role 写成中文、tools 写成单个字符串、metadata 写成数组时丢弃该字段而不是判死', () => {
    const out = normalizeCreateBody({
      name: 'daily-checkin',
      role: '提醒助手',
      tools: 'web_search',
      metadata: ['a'],
    })
    expect(out.role).toBeUndefined()
    expect(out.tools).toBeUndefined()
    expect(out.metadata).toBeUndefined()
  })

  it('非法 teamId 被删除，合法 uuid 保留', () => {
    expect(normalizeCreateBody({ name: 'a', teamId: 'personal' }).teamId).toBeUndefined()
    const uuid = '1e24b6cb-3ace-40a6-81df-9a6c28c914d4'
    expect(normalizeCreateBody({ name: 'a', teamId: uuid }).teamId).toBe(uuid)
  })

  it('scope 缺省补 personal，给了合法值不动', () => {
    expect(normalizeCreateBody({ name: 'a' }).scope).toBe('personal')
    expect(normalizeCreateBody({ name: 'a', scope: 'team' }).scope).toBe('team')
  })
})

describe('prepareCreateInput', () => {
  it('非 create 动作原样返回', () => {
    const raw = { action: 'list', ifVersion: 0 }
    expect(prepareCreateInput(raw)).toBe(raw)
  })

  it('create 裁掉白名单外的键（ifVersion / query / limit），保留白名单内的键', () => {
    const out = prepareCreateInput({
      action: 'create',
      name: '打卡小助手',
      description: '每天提醒我打卡',
      ifVersion: 0,
      query: 'x',
      limit: 20,
      temperature: '0.7',
    }) as Record<string, unknown>
    expect(out.ifVersion).toBeUndefined()
    expect(out.query).toBeUndefined()
    expect(out.limit).toBeUndefined()
    expect(out.temperature).toBe('0.7')
    expect(out.name).toMatch(AGENT_NAME_PATTERN)
    expect(out.displayName).toBe('打卡小助手')
  })

  it('非对象入参原样返回，交给 schema 报错', () => {
    expect(prepareCreateInput(null)).toBeNull()
    expect(prepareCreateInput('x')).toBe('x')
    expect(prepareCreateInput([1])).toEqual([1])
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
