// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
/**
 * 号池流引导队列状态层契约(2026-12-25):
 * - 只有存活会话(元数据在档)才允许入队;会话结束/不存在即 missing;
 * - 单流上限 8 条,超限 full;
 * - 拉取即清空(FIFO),会话归属不匹配的迟到删除不得误清同 key 新会话的队列。
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'

vi.mock('../../config/index.js', () => ({
  config: { SSE_REGISTRY_BACKEND: 'memory', REDIS_URL: 'redis://127.0.0.1:6379' },
}))

import { getSseStateStore, _resetSseStateStore } from '../sse-state-store.js'

const META = {
  replayKey: 'c-1:m-1',
  replicaId: 'r-1',
  upstreamSessionId: null,
  createdAt: Date.now(),
  owner: 'pool:owner-1',
  kind: 'pool' as const,
}

beforeEach(() => {
  _resetSseStateStore()
})

afterEach(() => {
  _resetSseStateStore()
})

describe('SseStateStore 号池流引导队列', () => {
  it('仅存活会话可入队,单流上限 8 条,先入先出', async () => {
    const store = getSseStateStore()
    expect(await store.enqueuePoolSteer('c-1:m-1', { queuedAt: 't0', text: 'x' })).toEqual({
      ok: false,
      reason: 'missing',
    })

    store.upsertSessionMeta(META)
    for (let i = 1; i <= 8; i += 1) {
      expect(
        await store.enqueuePoolSteer('c-1:m-1', { queuedAt: `t${i}`, text: `q${i}` }),
      ).toEqual({ ok: true, queued: i })
    }
    expect(await store.enqueuePoolSteer('c-1:m-1', { queuedAt: 't9', text: 'q9' })).toEqual({
      ok: false,
      reason: 'full',
    })

    const drained = await store.drainPoolSteer('c-1:m-1')
    expect(drained.map((item) => item.text)).toEqual(['q1', 'q2', 'q3', 'q4', 'q5', 'q6', 'q7', 'q8'])
    expect(await store.drainPoolSteer('c-1:m-1')).toEqual([])
  })

  it('带归属复核删除会话时同清队列;错主删除不误清', async () => {
    const store = getSseStateStore()
    store.upsertSessionMeta(META)
    await store.enqueuePoolSteer('c-1:m-1', { queuedAt: 't1', text: '新会话的引导' })

    store.deleteSessionMeta('c-1:m-1', 'pool:stale-owner')
    expect(await store.fetchSessionMeta('c-1:m-1')).not.toBeNull()
    expect((await store.drainPoolSteer('c-1:m-1')).map((i) => i.text)).toEqual(['新会话的引导'])

    await store.enqueuePoolSteer('c-1:m-1', { queuedAt: 't2', text: '收尾前的引导' })
    store.deleteSessionMeta('c-1:m-1', 'pool:owner-1')
    expect(await store.fetchSessionMeta('c-1:m-1')).toBeNull()
    expect(await store.drainPoolSteer('c-1:m-1')).toEqual([])
  })
})