// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
import { beforeEach, describe, expect, it } from 'vitest'
import { routeSessionOf } from '../src/utils/relay-caller-context.js'
import {
  completeMagpieSessionRoute,
  getMagpieSessionRoute,
  resetMagpieSessionRoutesForTest,
  setMagpieSessionRouteTryFail,
  setMagpieSessionRouteTryTierServed,
  touchMagpieSessionRoute,
  waitForMagpieSessionRoute,
} from '../src/services/relay-magpie-route-state.js'

describe('Magpie 会话路由状态（第 239 批）', () => {
  beforeEach(() => resetMagpieSessionRoutesForTest())

  it('解析 X-Magpie-Session 与常见 agent 会话头', () => {
    expect(routeSessionOf({ 'X-Magpie-Session': ' s-1 ' })).toBe('s-1')
    expect(routeSessionOf({ 'x-claude-code-session-id': 'cc-9' })).toBe('cc-9')
    expect(routeSessionOf({})).toBeUndefined()
  })

  it('记录路由、尝试与完成状态，可读回并递增 seq', () => {
    touchMagpieSessionRoute('s1', {
      callerId: 'key-1',
      asked: 'group/fast',
      group: 'fast',
      model: 'trae/gpt-5',
      effort: 'high',
      tries: [{ provider: 'trae', model: 'gpt-5', fallback: true, fail: 'http 500' }],
      done: false,
      status: 'running',
      served: null,
    })
    const first = getMagpieSessionRoute('s1', { callerId: 'key-1', full: false })
    expect(first).toMatchObject({
      asked: 'group/fast',
      group: 'fast',
      rule: null,
      model: 'trae/gpt-5',
      effort: 'high',
      done: false,
      status: 'running',
      served: null,
    })
    expect(first?.tries).toHaveLength(1)
    expect(first?.seq).toBeGreaterThan(0)

    completeMagpieSessionRoute('s1', { done: true, status: 'success', served: 'trae/gpt-5' })
    const done = getMagpieSessionRoute('s1', { callerId: 'key-1', full: false })
    expect(done?.done).toBe(true)
    expect(done?.served).toBe('trae/gpt-5')
    expect(done!.seq).toBeGreaterThan(first!.seq)
  })

  it('受限 Key 只能读自己的会话，完整权限 Key 可读全部', () => {
    touchMagpieSessionRoute('s2', { callerId: 'key-a', asked: 'm', done: true })
    expect(getMagpieSessionRoute('s2', { callerId: 'key-b', full: false })).toBeNull()
    expect(getMagpieSessionRoute('s2', { callerId: 'key-a', full: true })).not.toBeNull()
  })

  it('记录路由组命中规则，后续阶段保留，换新请求可清空', () => {
    touchMagpieSessionRoute('s4', {
      asked: 'group/fast',
      group: 'fast',
      rule: {
        ruleIndex: 2,
        use: 'group/fast/strong',
        useEffort: 'high',
        intent: 'coding',
      },
      status: 'routing',
      done: false,
    })
    const decided = getMagpieSessionRoute('s4', { full: true })
    expect(decided).toMatchObject({
      group: 'fast',
      status: 'routing',
      rule: { ruleIndex: 2, use: 'group/fast/strong', useEffort: 'high', intent: 'coding' },
    })

    touchMagpieSessionRoute('s4', {
      model: 'group/fast/strong',
      tries: [{ provider: 'trae', model: 'gpt-5' }],
      status: 'running',
    })
    expect(getMagpieSessionRoute('s4', { full: true })?.rule).toMatchObject({
      ruleIndex: 2,
      use: 'group/fast/strong',
    })

    touchMagpieSessionRoute('s4', { asked: 'plain-model', rule: null })
    expect(getMagpieSessionRoute('s4', { full: true })?.rule).toBeNull()

    touchMagpieSessionRoute('s4', {
      rule: { ruleIndex: -1, use: 'invalid-index' },
    })
    expect(getMagpieSessionRoute('s4', { full: true })?.rule).toBeNull()
  })

  it('tries 保留发送档位，成功后回填最后一跳 tier_served 并推高 seq', () => {
    touchMagpieSessionRoute('s5', {
      asked: 'gpt-5',
      tries: [
        { provider: 'trae', model: 'gpt-5', tier: 'priority', fallback: false },
        { provider: 'trae', model: 'gpt-5', tier: 'priority', fallback: true },
      ],
      status: 'running',
    })
    const before = getMagpieSessionRoute('s5', { full: true })
    expect(before?.tries[0]).toMatchObject({ tier: 'priority' })

    const updated = setMagpieSessionRouteTryTierServed('s5', ' Priority ')
    expect(updated?.tries[0]).toMatchObject({ tier: 'priority' })
    expect(updated?.tries[1]).toMatchObject({ tier: 'priority', tier_served: 'priority' })
    expect(updated!.seq).toBeGreaterThan(before!.seq)
    expect(setMagpieSessionRouteTryTierServed('s5', 'default')).toBeNull()
    expect(setMagpieSessionRouteTryTierServed('missing', 'priority')).toBeNull()
  })

  it('失败回填只改最后一跳，保留 tier 等已有字段并推高 seq', () => {
    touchMagpieSessionRoute('s6', {
      asked: 'claude-sonnet-4-5',
      model: 'claude-sonnet-4-5',
      tries: [
        { provider: 'anthropic', model: 'claude-sonnet-4-5', wire: 'claude-sonnet-4-5' },
        {
          provider: 'anthropic',
          model: 'claude-sonnet-4-5',
          wire: 'claude-sonnet-4-5',
          tier: 'priority',
          fallback: true,
        },
      ],
      status: 'running',
    })
    const before = getMagpieSessionRoute('s6', { full: true })
    const updated = setMagpieSessionRouteTryFail('s6', '  upstream 529  ')
    expect(updated?.tries[0]).not.toHaveProperty('fail')
    expect(updated?.tries[1]).toMatchObject({
      provider: 'anthropic',
      tier: 'priority',
      fallback: true,
      fail: 'upstream 529',
    })
    expect(updated!.seq).toBeGreaterThan(before!.seq)
    expect(setMagpieSessionRouteTryFail('s6', '')).toBeNull()
    expect(setMagpieSessionRouteTryFail('missing', 'x')).toBeNull()
  })

  it('after/wait 在当前 seq 已超过 after 时立即返回，缺失会话返回 null', async () => {
    const row = touchMagpieSessionRoute('s3', { asked: 'm', done: true })
    const got = await waitForMagpieSessionRoute({
      session: 's3',
      full: true,
      after: (row?.seq ?? 0) - 1,
      waitSeconds: 5,
    })
    expect(got?.seq).toBe(row?.seq)
    expect(await waitForMagpieSessionRoute({ session: 'missing', full: true })).toBeNull()
  })
})
