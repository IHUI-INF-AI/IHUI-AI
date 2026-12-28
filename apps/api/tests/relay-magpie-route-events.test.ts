// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { beforeEach, describe, expect, it } from 'vitest'
import {
  getMagpieRouteEventsAfter,
  recordGatewayRouteEnd,
  recordGatewayRouteStart,
  recordGatewayRouteUpdate,
  resetMagpieRouteEventsForTest,
  snapshotMagpieRouteEvents,
  subscribeMagpieRouteEvents,
  type MagpieRouteChange,
} from '../src/services/relay-magpie-route-events.js'
import {
  beginGatewayRequest,
  endGatewayRequest,
  resetGatewayConcurrencyForTest,
  snapshotMagpieConcurrency,
  updateGatewayRequest,
} from '../src/services/relay-magpie-concurrency.js'

beforeEach(() => {
  resetMagpieRouteEventsForTest()
  resetGatewayConcurrencyForTest()
})

describe('Magpie 路由实时事件（第 203 批）', () => {
  it('started/updated/done 生命周期：游标递增、快照只含在途、事件字段完整且不含敏感信息', () => {
    const started = recordGatewayRouteStart({
      id: 'rt_1',
      agent: 'codex',
      model: 'gpt-5',
      provider: 'openai',
      phase: 'upstream',
    })
    expect(started).toMatchObject({ cursor: 1, kind: 'started' })
    expect(started?.route).toMatchObject({
      id: 'rt_1',
      agent: 'codex',
      model: 'gpt-5',
      provider: 'openai',
      attempt: 1,
      fallback: false,
      phase: 'upstream',
      status: null,
      failed: false,
      ttft_ms: null,
    })
    expect(Number.isFinite(Date.parse(started!.route.time))).toBe(true)

    const updated = recordGatewayRouteUpdate('rt_1', {
      phase: 'slot',
      attempt: 2,
      fallback: true,
      provider: 'acc-a',
    })
    expect(updated).toMatchObject({ cursor: 2, kind: 'updated' })
    expect(updated?.route).toMatchObject({
      phase: 'slot',
      attempt: 2,
      fallback: true,
      provider: 'acc-a',
    })

    const snapshot = snapshotMagpieRouteEvents()
    expect(snapshot.cursor).toBe(2)
    expect(snapshot.active).toHaveLength(1)
    expect(snapshot.routes).toEqual(snapshot.active)
    expect(snapshot.active[0]).toMatchObject({ id: 'rt_1', phase: 'slot' })

    const ended = recordGatewayRouteEnd('rt_1', {
      status: 200,
      failed: false,
      ttft_ms: 120,
    })
    expect(ended).toMatchObject({ cursor: 3, kind: 'done' })
    expect(ended?.route).toMatchObject({
      id: 'rt_1',
      phase: 'done',
      status: 200,
      failed: false,
      ttft_ms: 120,
    })
    expect(snapshotMagpieRouteEvents().active).toEqual([])

    const after = getMagpieRouteEventsAfter(0)
    expect(after.ok).toBe(true)
    expect(after.events?.map((e) => e.kind)).toEqual(['started', 'updated', 'done'])
    const afterDone = getMagpieRouteEventsAfter(2)
    expect(afterDone.events?.map((e) => e.kind)).toEqual(['done'])
    const raw = JSON.stringify(after.events)
    expect(raw).not.toContain('prompt')
    expect(raw).not.toContain('session')
    expect(raw).not.toContain('account')
    expect(raw).not.toContain('key')

    recordGatewayRouteStart({ id: 'rt_2', agent: 'claude-code', model: 'claude-sonnet-4-6' })
    const dropped = recordGatewayRouteEnd('rt_2', { dropped: true })
    expect(dropped).toMatchObject({ kind: 'dropped' })
    expect(dropped?.route.phase).toBe('dropped')
  })

  it('游标校验：缺失/非法/未来/超出保留窗口均返回 snapshot_required，边界游标可续读', () => {
    expect(getMagpieRouteEventsAfter(undefined)).toEqual({
      ok: false,
      reason: 'snapshot_required',
    })
    expect(getMagpieRouteEventsAfter('abc').ok).toBe(false)
    recordGatewayRouteStart({ id: 'rt_keep', agent: 'codex', model: 'gpt-5' })
    expect(getMagpieRouteEventsAfter(99).ok).toBe(false)
    expect(getMagpieRouteEventsAfter(0).ok).toBe(true)
    for (let i = 0; i < 1005; i++) {
      recordGatewayRouteUpdate('rt_keep', { phase: 'upstream' })
    }
    const snap = snapshotMagpieRouteEvents()
    expect(snap.cursor).toBe(1006)
    expect(getMagpieRouteEventsAfter(0).ok).toBe(false)
    expect(getMagpieRouteEventsAfter(6).ok).toBe(true)
    expect(getMagpieRouteEventsAfter(6).events?.[0]?.cursor).toBe(7)
    const current = getMagpieRouteEventsAfter(snap.cursor)
    expect(current.ok).toBe(true)
    expect(current.events).toEqual([])
  })

  it('订阅收到实时事件，退订后不再收到', () => {
    const seen: MagpieRouteChange[] = []
    const unsubscribe = subscribeMagpieRouteEvents((change) => seen.push(change))
    recordGatewayRouteStart({ id: 'rt_sub', agent: 'codex', model: 'gpt-5' })
    recordGatewayRouteUpdate('rt_sub', { phase: 'rpm' })
    recordGatewayRouteEnd('rt_sub', { status: 500, failed: true })
    expect(seen.map((e) => e.kind)).toEqual(['started', 'updated', 'done'])
    expect(seen[2]?.route).toMatchObject({ status: 500, failed: true, phase: 'done' })
    unsubscribe()
    recordGatewayRouteStart({ id: 'rt_other' })
    expect(seen).toHaveLength(3)
  })

  it('并发登记自动驱动路由事件：begin/update/end 与并发快照同步并输出状态/失败', () => {
    const id = beginGatewayRequest({
      id: 'req_sync',
      agent: 'codex',
      model: 'gpt-5',
      provider: 'openai',
      session: 'secret-session',
      phase: 'upstream',
    })
    expect(id).toBe('req_sync')
    updateGatewayRequest(id, { provider: 'acc-b', phase: 'slot' })
    expect(snapshotMagpieConcurrency().active.map((a) => a.id)).toEqual(['req_sync'])
    expect(snapshotMagpieRouteEvents().active[0]).toMatchObject({
      id: 'req_sync',
      provider: 'acc-b',
      phase: 'slot',
    })
    endGatewayRequest(id, { status: 200, failed: false, ttft_ms: 88 })
    expect(snapshotMagpieConcurrency().active).toEqual([])
    const events = getMagpieRouteEventsAfter(0)
    expect(events.events?.map((e) => e.kind)).toEqual(['started', 'updated', 'done'])
    expect(events.events?.[2]?.route).toMatchObject({
      id: 'req_sync',
      phase: 'done',
      status: 200,
      failed: false,
      ttft_ms: 88,
    })
    expect(JSON.stringify(events.events)).not.toContain('secret-session')
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
