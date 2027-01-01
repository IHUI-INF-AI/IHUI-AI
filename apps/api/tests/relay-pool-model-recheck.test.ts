// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
/**
 * relay-pool-model-recheck 单测(2027-01-01):
 * 到期才复测、成功才清除 down、失败继续保持 down 且重新计时、异常不放行。
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import {
  isModelDown,
  listDueDownPoolModelEntries,
  POOL_MODEL_DOWN_RECHECK_AFTER_MS,
  recordModelNotFound,
  resetPoolModelHealthForTest,
} from '../src/services/relay-pool-model-health.js'
import {
  POOL_MODEL_RECHECK_TRANSIENT_RETRY_MS,
  recheckDuePoolModels,
} from '../src/services/relay-pool-model-recheck.js'

const T0 = new Date('2027-01-01T00:00:00.000Z').getTime()

function markDown(providerCode: string, model: string): void {
  recordModelNotFound(providerCode, model)
  recordModelNotFound(providerCode, model)
}

beforeEach(() => {
  resetPoolModelHealthForTest()
  vi.useFakeTimers()
  vi.setSystemTime(T0)
})

afterEach(() => {
  vi.useRealTimers()
})

describe('recheckDuePoolModels', () => {
  it('未到 20 分钟不复测;到期后只扫 down 模型', async () => {
    markDown('trae', 'trae/Dead-Model')
    recordModelNotFound('trae', 'alive-once')
    const calls: Array<[string, string]> = []
    const probe = async (providerCode: string, model: string) => {
      calls.push([providerCode, model])
      return { ok: false, kind: 'not_found' }
    }

    let summary = await recheckDuePoolModels({
      now: T0 + POOL_MODEL_DOWN_RECHECK_AFTER_MS - 1,
      probe,
    })
    expect(summary.checked).toBe(0)
    expect(calls).toEqual([])

    summary = await recheckDuePoolModels({ now: T0 + POOL_MODEL_DOWN_RECHECK_AFTER_MS, probe })
    expect(summary).toEqual({ checked: 1, recovered: 0, stillDown: 1, errors: 0 })
    expect(calls).toEqual([['trae', 'trae/Dead-Model']])
    expect(isModelDown('trae', 'dead-model')).toBe(true)
    expect(isModelDown('trae', 'alive-once')).toBe(false)
  })

  it('复测成功才清除 down,模型重新可选', async () => {
    markDown('trae', 'trae/Recovered-Model')
    const summary = await recheckDuePoolModels({
      now: T0 + POOL_MODEL_DOWN_RECHECK_AFTER_MS,
      probe: async () => ({ ok: true, kind: 'none' }),
    })
    expect(summary).toEqual({ checked: 1, recovered: 1, stillDown: 0, errors: 0 })
    expect(isModelDown('trae', 'recovered-model')).toBe(false)
    expect(listDueDownPoolModelEntries(T0 + POOL_MODEL_DOWN_RECHECK_AFTER_MS)).toHaveLength(0)
  })

  it('复测失败保持 down 并重新计时:同刻不重复打,再等 20 分钟才重试', async () => {
    markDown('trae', 'trae/Still-Dead')
    let calls = 0
    const probe = async () => {
      calls += 1
      return { ok: false, kind: 'not_found' }
    }
    const dueAt = T0 + POOL_MODEL_DOWN_RECHECK_AFTER_MS
    await recheckDuePoolModels({ now: dueAt, probe })
    expect(calls).toBe(1)
    // 同一时刻立刻再扫:刚重新计时,不再重复打上游
    let summary = await recheckDuePoolModels({ now: dueAt, probe })
    expect(summary.checked).toBe(0)
    expect(calls).toBe(1)
    expect(isModelDown('trae', 'still-dead')).toBe(true)

    // 再过 20 分钟才到期;即使复测仍未通过也不放回选择器
    summary = await recheckDuePoolModels({
      now: dueAt + POOL_MODEL_DOWN_RECHECK_AFTER_MS - 1,
      probe,
    })
    expect(summary.checked).toBe(0)
    summary = await recheckDuePoolModels({ now: dueAt + POOL_MODEL_DOWN_RECHECK_AFTER_MS, probe })
    expect(summary.checked).toBe(1)
    expect(calls).toBe(2)
    expect(isModelDown('trae', 'still-dead')).toBe(true)
  })

  it('复测遇账号冷却/无可用账号等未判定失败,5 分钟后即可重试而不长藏 20 分钟', async () => {
    markDown('trae', 'trae/No-Account-Model')
    const dueAt = T0 + POOL_MODEL_DOWN_RECHECK_AFTER_MS
    const summary = await recheckDuePoolModels({
      now: dueAt,
      probe: async () => ({ ok: false, kind: 'no_account', error: '账号都在冷却' }),
    })
    expect(summary).toEqual({ checked: 1, recovered: 0, stillDown: 1, errors: 0 })
    expect(isModelDown('trae', 'no-account-model')).toBe(true)
    expect(
      listDueDownPoolModelEntries(dueAt + POOL_MODEL_RECHECK_TRANSIENT_RETRY_MS - 1),
    ).toHaveLength(0)
    expect(listDueDownPoolModelEntries(dueAt + POOL_MODEL_RECHECK_TRANSIENT_RETRY_MS)).toHaveLength(
      1,
    )
  })

  it('复测抛错计入异常且保持 down,不把未判定当成功', async () => {
    markDown('workbuddy', 'workbuddy/Error-Model')
    const summary = await recheckDuePoolModels({
      now: T0 + POOL_MODEL_DOWN_RECHECK_AFTER_MS,
      probe: async () => {
        throw new Error('boom')
      },
    })
    expect(summary).toEqual({ checked: 1, recovered: 0, stillDown: 1, errors: 1 })
    expect(isModelDown('workbuddy', 'error-model')).toBe(true)
  })

  it('同一轮到期的多条按 checkedAt 先后复测,受 maxEntries 限制', async () => {
    markDown('trae', 'm-old')
    vi.advanceTimersByTime(1000)
    markDown('trae', 'm-mid')
    vi.advanceTimersByTime(1000)
    markDown('trae', 'm-new')
    const seen: string[] = []
    const probe = async (_providerCode: string, model: string) => {
      seen.push(model)
      return { ok: false, kind: 'not_found' }
    }
    const summary = await recheckDuePoolModels({
      now: Date.now() + POOL_MODEL_DOWN_RECHECK_AFTER_MS,
      maxEntries: 2,
      probe,
    })
    expect(summary.checked).toBe(2)
    expect(seen).toEqual(['m-old', 'm-mid'])
    // 未处理到的 m-new 仍在队列里,下一轮继续
    expect(
      listDueDownPoolModelEntries(Date.now() + POOL_MODEL_DOWN_RECHECK_AFTER_MS).map(
        (e) => e.modelId,
      ),
    ).toEqual(['m-new'])
  })
})
